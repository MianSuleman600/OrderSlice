import { AdminReportsRepository } from "./reports.repository.js";
import { toNumber } from "../shared/admin.utils.js";
import { prisma } from "../../config/prisma.js";

// Quote for CSV AND neutralise spreadsheet formula injection (leading =,+,-,@).
const csvValue = (value: string): string => {
  const sanitized = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${sanitized.replace(/"/g, '""')}"`;
};

class AdminReportsService {
  async listReports(shopId?: string) {
    const [shopsCount, leadsCount, ordersCount, deliveredOrdersCount, activeSubsCount] = await Promise.all([
      AdminReportsRepository.countShops(shopId),
      AdminReportsRepository.countLeads(),
      AdminReportsRepository.countOrders(shopId),
      AdminReportsRepository.countDeliveredOrders(shopId),
      AdminReportsRepository.countActiveSubscriptions(shopId),
    ]);

    const generatedAt = new Date().toISOString();

    return [
      { id: "shops-registry", title: "Shops Registry", scope: "Platform", type: "CSV", generatedAt, rows: shopsCount, status: "ready" },
      { id: "leads-pipeline", title: "Leads Pipeline", scope: "Platform", type: "CSV", generatedAt, rows: leadsCount, status: "ready" },
      { id: "orders-monitor", title: "Orders Monitor", scope: "Platform", type: "CSV", generatedAt, rows: ordersCount, status: "ready" },
      { id: "finance-settlement", title: "Finance Settlement", scope: "Platform", type: "CSV", generatedAt, rows: deliveredOrdersCount, status: "ready" },
      { id: "subscriptions-registry", title: "Subscriptions Registry", scope: "Platform", type: "CSV", generatedAt, rows: activeSubsCount, status: "ready" },
    ];
  }

  async getReconciliation(shopId?: string) {
    const orderWhere: Record<string, unknown> = { status: "delivered" };
    if (shopId) orderWhere.shopId = shopId;

    const [deliveredAgg, completedPayouts, pendingPayouts] = await Promise.all([
      prisma.order.aggregate({
        where: orderWhere as any,
        _sum:   { totalAmount: true, platformFee: true },
        _count: { id: true },
      }),
      prisma.payoutRequest.aggregate({
        where: { status: "completed", ...(shopId ? { shopId } : {}) } as any,
        _sum:   { amount: true },
        _count: { id: true },
      }),
      prisma.payoutRequest.aggregate({
        where: { status: "pending", ...(shopId ? { shopId } : {}) } as any,
        _sum:   { amount: true },
        _count: { id: true },
      }),
    ]);

    const gmv             = toNumber(deliveredAgg._sum.totalAmount    ?? 0);
    const platformRevenue = toNumber(deliveredAgg._sum.platformFee    ?? 0);
    const netShopRevenue  = gmv - platformRevenue;
    const paidOut         = toNumber(completedPayouts._sum.amount     ?? 0);
    const pendingAmount   = toNumber(pendingPayouts._sum.amount       ?? 0);

    return {
      deliveredOrderCount: deliveredAgg._count.id,
      gmv:                 parseFloat(gmv.toFixed(2)),
      platformRevenue:     parseFloat(platformRevenue.toFixed(2)),
      netShopRevenue:      parseFloat(netShopRevenue.toFixed(2)),
      paidOut:             parseFloat(paidOut.toFixed(2)),
      pendingAmount:       parseFloat(pendingAmount.toFixed(2)),
      pendingCount:        pendingPayouts._count.id,
      generatedAt:         new Date().toISOString(),
    };
  }

  async buildCsv(reportType: "shops" | "leads" | "orders" | "finance" | "subscriptions", shopId?: string) {
    if (reportType === "shops") {
      const shops = await AdminReportsRepository.findShopsWithOwners(shopId);
      return [
        "shopId,shopName,status,ownerName,ownerEmail,createdAt",
        ...shops.map((shop) => [
          shop.id, csvValue(shop.profile?.shopName ?? "Unnamed shop"), shop.status,
          csvValue(shop.owner.fullName ?? "Unknown owner"), csvValue(shop.owner.user.email ?? ''),
          shop.createdAt.toISOString(),
        ].join(",")),
      ].join("\n");
    }

    if (reportType === "leads") {
      const leads = await AdminReportsRepository.findAllLeads();
      return [
        "leadId,name,shopName,phone,email,status,createdAt",
        ...leads.map((lead) => [
          lead.id, csvValue(lead.name), csvValue(lead.shopName), csvValue(lead.phone),
          csvValue(lead.email ?? ''), lead.status, lead.createdAt.toISOString(),
        ].join(",")),
      ].join("\n");
    }

    if (reportType === "orders") {
      const orders = await AdminReportsRepository.findOrdersWithShopAndCustomer(shopId);
      return [
        "orderId,shopName,customer,status,total,placedAt",
        ...orders.map((order) => [
          order.id, csvValue(order.shop.profile?.shopName ?? "Unnamed shop"),
          csvValue(order.customer?.profile?.fullName ?? "Guest customer"),
          order.status, toNumber(order.totalAmount).toFixed(2), order.createdAt.toISOString(),
        ].join(",")),
      ].join("\n");
    }

    if (reportType === "subscriptions") {
      const subs = await AdminReportsRepository.findSubscriptionsWithShop(shopId);
      return [
        "shopName,planTier,amount,currency,billingInterval,status,currentPeriodStart,currentPeriodEnd",
        ...subs.map((sub) => [
          csvValue(sub.shop.profile?.shopName ?? "Unnamed shop"),
          sub.planId,
          toNumber(sub.amount ?? 0).toFixed(2),
          sub.currency,
          sub.billingInterval,
          sub.status,
          sub.currentPeriodStart.toISOString(),
          sub.currentPeriodEnd?.toISOString() ?? "",
        ].join(",")),
      ].join("\n");
    }

    const deliveredOrders = await AdminReportsRepository.findDeliveredOrdersWithItems(shopId);
    return [
      "orderId,shopName,grossSales,payout,deliveredAt",
      ...deliveredOrders.map((order) => {
        const grossSales = toNumber(order.totalAmount);
        return [
          order.id, csvValue(order.shop.profile?.shopName ?? "Unnamed shop"),
          grossSales.toFixed(2), grossSales.toFixed(2), order.createdAt.toISOString(),
        ].join(",");
      }),
    ].join("\n");
  }
}

export default new AdminReportsService();
