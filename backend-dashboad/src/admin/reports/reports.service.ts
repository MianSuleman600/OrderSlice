// src/admin/reports/reports.service.ts
//
// Business logic layer — delegates DB access to the repository.

import { AdminReportsRepository } from "./reports.repository.js";
import { toNumber } from "../shared/admin.utils.js";
import { calculateBaseSubtotal, calculateCommissionTotal } from "../../utils/pricing.js";

const csvValue = (value: string): string => `"${value.replace(/"/g, '""')}"`;

class AdminReportsService {
  async listReports() {
    const [shopsCount, leadsCount, ordersCount, deliveredOrdersCount] = await Promise.all([
      AdminReportsRepository.countShops(),
      AdminReportsRepository.countLeads(),
      AdminReportsRepository.countOrders(),
      AdminReportsRepository.countDeliveredOrders(),
    ]);

    const generatedAt = new Date().toISOString();

    return [
      { id: "shops-registry", title: "Shops Registry", scope: "Platform", type: "CSV", generatedAt, rows: shopsCount, status: "ready" },
      { id: "leads-pipeline", title: "Leads Pipeline", scope: "Platform", type: "CSV", generatedAt, rows: leadsCount, status: "ready" },
      { id: "orders-monitor", title: "Orders Monitor", scope: "Platform", type: "CSV", generatedAt, rows: ordersCount, status: "ready" },
      { id: "finance-settlement", title: "Finance Settlement", scope: "Platform", type: "CSV", generatedAt, rows: deliveredOrdersCount, status: "ready" },
    ];
  }

  async buildCsv(reportType: "shops" | "leads" | "orders" | "finance") {
    if (reportType === "shops") {
      const shops = await AdminReportsRepository.findShopsWithOwners();

      return [
        "shopId,shopName,status,ownerName,ownerEmail,createdAt",
        ...shops.map((shop) => [shop.id, csvValue(shop.profile?.shopName ?? "Unnamed shop"), shop.status, csvValue(shop.owner.fullName ?? "Unknown owner"), shop.owner.user.email, shop.createdAt.toISOString()].join(",")),
      ].join("\n");
    }

    if (reportType === "leads") {
      const leads = await AdminReportsRepository.findAllLeads();
      return [
        "leadId,name,shopName,phone,email,status,createdAt",
        ...leads.map((lead) => [lead.id, csvValue(lead.name), csvValue(lead.shopName), csvValue(lead.phone), lead.email, lead.status, lead.createdAt.toISOString()].join(",")),
      ].join("\n");
    }

    if (reportType === "orders") {
      const orders = await AdminReportsRepository.findOrdersWithShopAndCustomer();

      return [
        "orderId,shopName,customer,status,total,placedAt",
        ...orders.map((order) => [order.id, csvValue(order.shop.profile?.shopName ?? "Unnamed shop"), csvValue(order.customer?.profile?.fullName ?? "Guest customer"), order.status, toNumber(order.totalAmount).toFixed(2), order.createdAt.toISOString()].join(",")),
      ].join("\n");
    }

    const deliveredOrders = await AdminReportsRepository.findDeliveredOrdersWithItems();

    return [
      "orderId,shopName,grossSales,commission,payout,deliveredAt",
      ...deliveredOrders.map((order) => {
        const grossSales = toNumber(order.totalAmount);
        const commission = order.items.reduce(
          (sum, item) => sum + calculateCommissionTotal(item.quantity, toNumber(item.unitCommissionAmount)),
          0,
        );
        const payout = order.items.reduce(
          (sum, item) => sum + calculateBaseSubtotal(item.quantity, toNumber(item.baseUnitPrice)),
          0,
        );
        return [order.id, csvValue(order.shop.profile?.shopName ?? "Unnamed shop"), grossSales.toFixed(2), commission.toFixed(2), payout.toFixed(2), order.createdAt.toISOString()].join(",");
      }),
    ].join("\n");
  }
}

export default new AdminReportsService();
