// src/admin/overview/overview.service.ts
//
// Business logic layer — delegates DB access to the repository.

import { AdminOverviewRepository } from "./overview.repository.js";
import { dateKey, startOfTodayUtc, toNumber } from "../shared/admin.utils.js";
import { calculateCommissionTotal } from "../../utils/pricing.js";
import alertsService from "../alerts/alerts.service.js";

const STUCK_ORDER_WINDOW_MINUTES = 45;

type ShopHealthRow = {
  shopId: string;
  shopName: string;
  status: string;
  isAcceptingOrders: boolean;
  todaysOrders: number;
  liveOrders: number;
  stuckOrders: number;
  lowStockAlerts: number;
  successRate: number;
};

class AdminOverviewService {
  async getOverview() {
    const startOfToday = startOfTodayUtc();
    const startOfWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const stuckBefore = new Date(Date.now() - STUCK_ORDER_WINDOW_MINUTES * 60 * 1000);

    const [
      leadCount,
      shops,
      deliveredOrders,
      deliveredOrdersToday,
      weeklyOrders,
      unreadInventoryNotifications,
      stuckOrders,
      alerts,
    ] = await Promise.all([
      AdminOverviewRepository.countLeads(),
      AdminOverviewRepository.findShops(),
      AdminOverviewRepository.findDeliveredOrderItems(),
      AdminOverviewRepository.findDeliveredOrderItemsSince(startOfToday),
      AdminOverviewRepository.findOrdersSince(startOfWeek),
      AdminOverviewRepository.findUnreadInventoryNotifications(),
      AdminOverviewRepository.findStuckOrders(stuckBefore),
      alertsService.listPriorityAlerts(10),
    ]);

    const totalIncome = deliveredOrders.reduce(
      (sum, order) =>
        sum +
        order.items.reduce(
          (lineTotal, item) => lineTotal + calculateCommissionTotal(item.quantity, toNumber(item.unitCommissionAmount)),
          0,
        ),
      0,
    );

    const dailyIncome = deliveredOrdersToday.reduce(
      (sum, order) =>
        sum +
        order.items.reduce(
          (lineTotal, item) => lineTotal + calculateCommissionTotal(item.quantity, toNumber(item.unitCommissionAmount)),
          0,
        ),
      0,
    );

    const activeShops = shops.filter((shop) => shop.status === "active").length;
    const activeOperationalShops = shops.filter((shop) => shop.status === "active" && shop.isAcceptingOrders).length;
    const pausedOrderIntakeShops = shops.filter((shop) => shop.status === "active" && !shop.isAcceptingOrders).length;

    const weeklyByShop = new Map<string, {
      todaysOrders: number;
      liveOrders: number;
      completed: number;
      cancelled: number;
    }>();

    let weekDelivered = 0;
    let weekCancelled = 0;

    for (const order of weeklyOrders) {
      const bucket = weeklyByShop.get(order.shopId) ?? {
        todaysOrders: 0,
        liveOrders: 0,
        completed: 0,
        cancelled: 0,
      };

      if (order.createdAt >= startOfToday) {
        bucket.todaysOrders += 1;
      }

      if (["new", "accepted", "preparing", "ready", "dispatched"].includes(order.status)) {
        bucket.liveOrders += 1;
      }

      if (order.status === "delivered") {
        bucket.completed += 1;
        weekDelivered += 1;
      }

      if (order.status === "cancelled") {
        bucket.cancelled += 1;
        weekCancelled += 1;
      }

      weeklyByShop.set(order.shopId, bucket);
    }

    const inventoryAlertsByShop = new Map<string, typeof unreadInventoryNotifications>();
    for (const alert of unreadInventoryNotifications) {
      const bucket = inventoryAlertsByShop.get(alert.shopId) ?? [];
      bucket.push(alert);
      inventoryAlertsByShop.set(alert.shopId, bucket);
    }

    const stuckOrdersByShop = new Map<string, number>();
    for (const order of stuckOrders) {
      stuckOrdersByShop.set(order.shopId, (stuckOrdersByShop.get(order.shopId) ?? 0) + 1);
    }

    const shopHealth: ShopHealthRow[] = shops
      .map((shop) => {
        const weekly = weeklyByShop.get(shop.id) ?? {
          todaysOrders: 0,
          liveOrders: 0,
          completed: 0,
          cancelled: 0,
        };
        const closedOrders = weekly.completed + weekly.cancelled;
        const successRate = closedOrders > 0 ? Number(((weekly.completed / closedOrders) * 100).toFixed(1)) : 100;

        return {
          shopId: shop.id,
          shopName: shop.profile?.shopName ?? "Unnamed shop",
          status: shop.status,
          isAcceptingOrders: shop.isAcceptingOrders,
          todaysOrders: weekly.todaysOrders,
          liveOrders: weekly.liveOrders,
          stuckOrders: stuckOrdersByShop.get(shop.id) ?? 0,
          lowStockAlerts: inventoryAlertsByShop.get(shop.id)?.length ?? 0,
          successRate,
        };
      })
      .sort((left, right) => {
        const rightRisk = right.stuckOrders * 4 + right.lowStockAlerts * 2 + (right.isAcceptingOrders ? 0 : 3);
        const leftRisk = left.stuckOrders * 4 + left.lowStockAlerts * 2 + (left.isAcceptingOrders ? 0 : 3);
        return rightRisk - leftRisk || right.liveOrders - left.liveOrders;
      })
      .slice(0, 8);

    const weekClosed = weekDelivered + weekCancelled;
    const successRate = weekClosed > 0 ? Number(((weekDelivered / weekClosed) * 100).toFixed(1)) : 100;
    const cancellationRate = weekClosed > 0 ? Number(((weekCancelled / weekClosed) * 100).toFixed(1)) : 0;
    const shopsWithLowStock = new Set(unreadInventoryNotifications.map((alert) => alert.shopId)).size;
    const shopsWithStuckOrders = new Set(stuckOrders.map((order) => order.shopId)).size;

    return {
      totalIncome: Number(totalIncome.toFixed(2)),
      dailyIncome: Number(dailyIncome.toFixed(2)),
      totalLeads: leadCount,
      activeShops,
      activeOperationalShops,
      pausedOrderIntakeShops,
      healthSummary: {
        shopsWithLowStock,
        shopsWithStuckOrders,
        stuckOrders: stuckOrders.length,
        weekSuccessRate: successRate,
        weekCancellationRate: cancellationRate,
      },
      shopHealth,
      alerts,
    };
  }

  async getIncomeChart() {
    const orders = await AdminOverviewRepository.findDeliveredOrdersWithItemDates();

    const totals = new Map<string, number>();
    for (const order of orders) {
      const key = dateKey(order.createdAt);
      const income = order.items.reduce(
        (sum, item) => sum + calculateCommissionTotal(item.quantity, toNumber(item.unitCommissionAmount)),
        0,
      );
      totals.set(key, (totals.get(key) ?? 0) + income);
    }

    return [...totals.entries()].map(([date, income]) => ({
      date,
      income: Number(income.toFixed(2)),
    }));
  }
}

export default new AdminOverviewService();
