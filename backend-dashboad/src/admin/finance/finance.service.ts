import { AdminFinanceRepository } from "./finance.repository.js";
import { toNumber } from "../shared/admin.utils.js";
import { prisma } from "../../config/prisma.js";

class AdminFinanceService {
  async getFinanceHub(dateFrom?: string, dateTo?: string, shopId?: string) {
    const where: Record<string, unknown> = { status: "delivered" };
    if (dateFrom || dateTo) {
      const createdAt: Record<string, Date> = {};
      if (dateFrom) createdAt.gte = new Date(dateFrom);
      if (dateTo) createdAt.lte = new Date(dateTo);
      where.createdAt = createdAt;
    }

    const shopsWhere: Record<string, unknown> = {};
    if (shopId) shopsWhere.id = shopId;

    const shops = await AdminFinanceRepository.findShopsWithDeliveredOrders(where, shopsWhere);

    const settlements = shops
      .map((shop) => {
        const totalAmount = shop.orders.reduce((sum, order) => sum + toNumber(order.totalAmount), 0);
        const orders = shop.orders.length;
        const latestOrderAt = shop.orders.reduce<Date | null>((latest, order) => {
          if (latest == null || order.createdAt > latest) return order.createdAt;
          return latest;
        }, null);
        const ageMs = latestOrderAt ? Date.now() - latestOrderAt.getTime() : 0;

        return {
          id: `SET-${shop.id.slice(0, 8).toUpperCase()}`,
          period: dateFrom && dateTo ? `${dateFrom} to ${dateTo}` : "Lifetime",
          shopName: shop.profile?.shopName ?? "Unnamed shop",
          totalAmount: Number(totalAmount.toFixed(2)),
          orders,
          status: totalAmount === 0 ? "pending" : ageMs > 7 * 24 * 60 * 60 * 1000 ? "paid" : ageMs > 2 * 24 * 60 * 60 * 1000 ? "processing" : "pending",
        };
      })
      .filter((row) => row.totalAmount > 0)
      .sort((a, b) => b.totalAmount - a.totalAmount);

    const subscriptions = await prisma.subscription.findMany({
      where: { status: "active" },
      select: { amount: true, planId: true, billingInterval: true },
    });

    const subscriptionRevenue = subscriptions.reduce((sum, sub) => sum + toNumber(sub.amount ?? 0), 0);
    const activeSubscriptions = subscriptions.length;

    return {
      summary: {
        totalGrossSales: Number(settlements.reduce((sum, row) => sum + row.totalAmount, 0).toFixed(2)),
        totalOrders: settlements.reduce((sum, row) => sum + row.orders, 0),
        totalPendingPayouts: Number(
          settlements.filter((row) => row.status === "pending" || row.status === "processing").reduce((sum, row) => sum + row.totalAmount, 0).toFixed(2),
        ),
        paidSettlements: settlements.filter((row) => row.status === "paid").length,
        subscriptionRevenue: Number(subscriptionRevenue.toFixed(2)),
        activeSubscriptions,
      },
      settlements,
    };
  }
}

export default new AdminFinanceService();
