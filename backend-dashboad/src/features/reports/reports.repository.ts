import { prisma } from "../../config/prisma.js";

// Hard cap on rows pulled into a single CSV export to bound memory. The newest
// REPORT_ROW_CAP rows are returned; callers note when truncation may apply.
export const REPORT_ROW_CAP = 10_000;

export const OwnerReportsRepository = {
  async countOrders(shopId: string) { return prisma.order.count({ where: { shopId } }); },
  async countDeliveredOrders(shopId: string) { return prisma.order.count({ where: { shopId, status: "delivered" } }); },
  async countActiveInventory(shopId: string) { return prisma.inventoryItem.count({ where: { shopId, isActive: true } }); },
  async countOrdersWithPayment(shopId: string) { return prisma.order.count({ where: { shopId, paymentType: { not: null } } }); },

  async findDeliveredOrdersWithItems(shopId: string) {
    return prisma.order.findMany({
      where:   { shopId, status: "delivered" },
      orderBy: { createdAt: "desc" },
      take: REPORT_ROW_CAP,
    });
  },

  async findInventoryItems(shopId: string) {
    return prisma.inventoryItem.findMany({ where: { shopId }, orderBy: { updatedAt: "desc" }, take: REPORT_ROW_CAP });
  },

  async findOrdersWithCustomer(shopId: string) {
    return prisma.order.findMany({
      where: { shopId },
      include: { customer: { include: { profile: true } } },
      orderBy: { createdAt: "desc" },
      take: REPORT_ROW_CAP,
    });
  },

  async findOrdersWithPayment(shopId: string) {
    return prisma.order.findMany({
      where: { shopId, paymentType: { not: null } },
      include: { customer: { include: { profile: true } } },
      orderBy: { createdAt: "desc" },
      take: REPORT_ROW_CAP,
    });
  },
};
