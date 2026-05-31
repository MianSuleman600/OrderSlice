// src/features/reports/reports.repository.ts
//
// Data-access layer for owner-facing reports.

import { prisma } from "../../config/prisma.js";

export const OwnerReportsRepository = {
  async countOrders(shopId: string) {
    return prisma.order.count({ where: { shopId } });
  },

  async countDeliveredOrders(shopId: string) {
    return prisma.order.count({ where: { shopId, status: "delivered" } });
  },

  async countActiveInventory(shopId: string) {
    return prisma.inventoryItem.count({ where: { shopId, isActive: true } });
  },

  async countOrdersWithPayment(shopId: string) {
    return prisma.order.count({ where: { shopId, paymentType: { not: null } } });
  },

  async findDeliveredOrdersWithItems(shopId: string) {
    return prisma.order.findMany({
      where:   { shopId, status: "delivered" },
      include: {
        items: { select: { quantity: true, unitCommissionAmount: true, baseUnitPrice: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async findInventoryItems(shopId: string) {
    return prisma.inventoryItem.findMany({
      where:   { shopId },
      orderBy: { updatedAt: "desc" },
    });
  },

  async findOrdersWithCustomer(shopId: string) {
    return prisma.order.findMany({
      where:   { shopId },
      include: {
        customer: { include: { profile: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async findOrdersWithPayment(shopId: string) {
    return prisma.order.findMany({
      where:   { shopId, paymentType: { not: null } },
      include: {
        customer: { include: { profile: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  },
};
