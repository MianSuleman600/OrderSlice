// src/features/reports/reports.service.ts
//
// Business logic layer — delegates DB access to the repository.

import { OwnerReportsRepository } from "./reports.repository.js";
import { toNumber } from "../../admin/shared/admin.utils.js";
import { calculateBaseSubtotal, calculateCommissionTotal } from "../../utils/pricing.js";
import type { OwnerReportType } from "./reports.schema.js";

const csvValue = (value: string): string => `"${value.replace(/"/g, '""')}"`;

class OwnerReportsService {
  async listReports(shopId: string) {
    const [ordersCount, deliveredOrdersCount, inventoryCount, paymentRows] = await Promise.all([
      OwnerReportsRepository.countOrders(shopId),
      OwnerReportsRepository.countDeliveredOrders(shopId),
      OwnerReportsRepository.countActiveInventory(shopId),
      OwnerReportsRepository.countOrdersWithPayment(shopId),
    ]);

    const generatedAtIso = new Date().toISOString();

    return [
      {
        id: "sales-daily-summary",
        name: "Daily Sales Summary",
        type: "sales",
        level: "ops",
        status: "ready",
        generatedAtIso,
        periodLabel: "Live snapshot",
        rows: deliveredOrdersCount,
        fileSizeKb: Math.max(24, deliveredOrdersCount * 2),
      },
      {
        id: "inventory-consumption",
        name: "Inventory Consumption",
        type: "inventory",
        level: "ops",
        status: inventoryCount > 0 ? "ready" : "processing",
        generatedAtIso,
        periodLabel: "Current cycle",
        rows: inventoryCount,
        fileSizeKb: Math.max(18, inventoryCount * 2),
      },
      {
        id: "order-fulfillment-funnel",
        name: "Order Fulfillment Funnel",
        type: "orders",
        level: "ops",
        status: ordersCount > 0 ? "ready" : "processing",
        generatedAtIso,
        periodLabel: "Live snapshot",
        rows: ordersCount,
        fileSizeKb: Math.max(20, ordersCount * 2),
      },
      {
        id: "payment-status-audit",
        name: "Payment Status Audit",
        type: "payments",
        level: "executive",
        status: paymentRows > 0 ? "ready" : "processing",
        generatedAtIso,
        periodLabel: "Current cycle",
        rows: paymentRows,
        fileSizeKb: Math.max(20, paymentRows * 2),
      },
    ] as const;
  }

  async buildCsv(shopId: string, reportType: OwnerReportType) {
    if (reportType === "sales") {
      const orders = await OwnerReportsRepository.findDeliveredOrdersWithItems(shopId);

      return [
        "orderId,deliveredAt,grossSales,commission,payout,status",
        ...orders.map((order) => {
          const grossSales = toNumber(order.totalAmount);
          const commission = order.items.reduce((sum, item) => sum + calculateCommissionTotal(item.quantity, toNumber(item.unitCommissionAmount)), 0);
          const payout = order.items.reduce((sum, item) => sum + calculateBaseSubtotal(item.quantity, toNumber(item.baseUnitPrice)), 0);
          return [order.id, order.createdAt.toISOString(), grossSales.toFixed(2), commission.toFixed(2), payout.toFixed(2), order.status].join(",");
        }),
      ].join("\n");
    }

    if (reportType === "inventory") {
      const inventory = await OwnerReportsRepository.findInventoryItems(shopId);

      return [
        "itemId,name,sku,category,unit,currentStock,reservedStock,reorderPoint,isActive,updatedAt",
        ...inventory.map((item) => [
          item.id,
          csvValue(item.name),
          csvValue(item.sku),
          item.category,
          item.unit,
          toNumber(item.currentStock).toFixed(4),
          toNumber(item.reservedStock).toFixed(4),
          toNumber(item.reorderPoint).toFixed(4),
          item.isActive,
          item.updatedAt.toISOString(),
        ].join(",")),
      ].join("\n");
    }

    if (reportType === "orders") {
      const orders = await OwnerReportsRepository.findOrdersWithCustomer(shopId);

      return [
        "orderId,customer,status,orderType,paymentType,totalAmount,createdAt",
        ...orders.map((order) => [
          order.id,
          csvValue(order.customer?.profile.fullName ?? "Guest customer"),
          order.status,
          order.orderType,
          order.paymentType ?? "unknown",
          toNumber(order.totalAmount).toFixed(2),
          order.createdAt.toISOString(),
        ].join(",")),
      ].join("\n");
    }

    const orders = await OwnerReportsRepository.findOrdersWithPayment(shopId);

    return [
      "orderId,customer,paymentType,status,grossAmount,processingFee,netAmount,createdAt",
      ...orders.map((order) => {
        const grossAmount = toNumber(order.totalAmount);
        const processingFee = String(order.paymentType) === "card" ? grossAmount * 0.022 : order.paymentType === "online" ? grossAmount * 0.015 : 0;
        const netAmount = order.status === "cancelled" ? 0 : grossAmount - processingFee;
        return [
          order.id,
          csvValue(order.customer?.profile.fullName ?? "Guest customer"),
          order.paymentType ?? "unknown",
          order.status,
          grossAmount.toFixed(2),
          processingFee.toFixed(2),
          netAmount.toFixed(2),
          order.createdAt.toISOString(),
        ].join(",");
      }),
    ].join("\n");
  }
}

export default new OwnerReportsService();
