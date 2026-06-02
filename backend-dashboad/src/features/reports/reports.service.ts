import { OwnerReportsRepository } from "./reports.repository.js";
import { toNumber } from "../../admin/shared/admin.utils.js";
import type { OwnerReportType } from "./reports.schema.js";

// Quote for CSV AND neutralise spreadsheet formula injection: a leading
// =, +, -, @ (or tab/CR) is prefixed with an apostrophe so Excel/Sheets treat
// it as text, not a formula.
const csvValue = (value: string): string => {
  const sanitized = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${sanitized.replace(/"/g, '""')}"`;
};

class OwnerReportsService {
  async listReports(shopId: string) {
    const [ordersCount, deliveredOrdersCount, inventoryCount, paymentRows] = await Promise.all([
      OwnerReportsRepository.countOrders(shopId),
      OwnerReportsRepository.countDeliveredOrders(shopId),
      OwnerReportsRepository.countActiveInventory(shopId),
      OwnerReportsRepository.countOrdersWithPayment(shopId),
    ]);

    // Reports are generated live on download, so they are always immediately
    // available. "empty" simply means there are no rows yet — not a failure.
    const generatedAtIso = new Date().toISOString();
    const readiness = (rows: number) => (rows > 0 ? "ready" : "empty");

    return [
      { id: "sales-daily-summary", name: "Daily Sales Summary", type: "sales", level: "ops", status: readiness(deliveredOrdersCount), generatedAtIso, periodLabel: "Live snapshot", rows: deliveredOrdersCount },
      { id: "inventory-consumption", name: "Inventory Consumption", type: "inventory", level: "ops", status: readiness(inventoryCount), generatedAtIso, periodLabel: "Current cycle", rows: inventoryCount },
      { id: "order-fulfillment-funnel", name: "Order Fulfillment Funnel", type: "orders", level: "ops", status: readiness(ordersCount), generatedAtIso, periodLabel: "Live snapshot", rows: ordersCount },
      { id: "payment-status-audit", name: "Payment Status Audit", type: "payments", level: "executive", status: readiness(paymentRows), generatedAtIso, periodLabel: "Current cycle", rows: paymentRows },
    ] as const;
  }

  async buildCsv(shopId: string, reportType: OwnerReportType) {
    if (reportType === "sales") {
      const orders = await OwnerReportsRepository.findDeliveredOrdersWithItems(shopId);
      return [
        "orderId,deliveredAt,grossSales,status",
        ...orders.map((order) => [
          order.id, order.createdAt.toISOString(),
          toNumber(order.totalAmount).toFixed(2), order.status,
        ].join(",")),
      ].join("\n");
    }

    if (reportType === "inventory") {
      const inventory = await OwnerReportsRepository.findInventoryItems(shopId);
      return [
        "itemId,name,sku,category,unit,currentStock,reservedStock,reorderPoint,isActive,updatedAt",
        ...inventory.map((item) => [
          item.id, csvValue(item.name), csvValue(item.sku), item.category, item.unit,
          toNumber(item.currentStock).toFixed(4), toNumber(item.reservedStock).toFixed(4),
          toNumber(item.reorderPoint).toFixed(4), item.isActive, item.updatedAt.toISOString(),
        ].join(",")),
      ].join("\n");
    }

    if (reportType === "orders") {
      const orders = await OwnerReportsRepository.findOrdersWithCustomer(shopId);
      return [
        "orderId,customer,status,orderType,paymentType,totalAmount,createdAt",
        ...orders.map((order) => [
          order.id, csvValue(order.customer?.profile?.fullName ?? "Guest customer"),
          order.status, order.orderType, order.paymentType ?? "unknown",
          toNumber(order.totalAmount).toFixed(2), order.createdAt.toISOString(),
        ].join(",")),
      ].join("\n");
    }

    const orders = await OwnerReportsRepository.findOrdersWithPayment(shopId);
    return [
      "orderId,customer,paymentType,status,grossAmount,netAmount,createdAt",
      ...orders.map((order) => {
        const grossAmount = toNumber(order.totalAmount);
        const netAmount = order.status === "cancelled" ? 0 : grossAmount;
        return [
          order.id, csvValue(order.customer?.profile?.fullName ?? "Guest customer"),
          order.paymentType ?? "unknown", order.status,
          grossAmount.toFixed(2), netAmount.toFixed(2), order.createdAt.toISOString(),
        ].join(",");
      }),
    ].join("\n");
  }
}

export default new OwnerReportsService();
