// src/admin/overview/overview.repository.ts
//
// Data-access layer for admin overview dashboard.

import { prisma } from "../../config/prisma.js";

export const AdminOverviewRepository = {
  async countLeads() {
    return prisma.lead.count();
  },

  async findShops() {
    return prisma.shop.findMany({
      select: {
        id: true,
        status: true,
        isAcceptingOrders: true,
        ordersPausedAt: true,
        profile: { select: { shopName: true } },
      },
      orderBy: { createdAt: "asc" },
    });
  },

  async findDeliveredOrderItems() {
    return prisma.order.findMany({
      where:  { status: "delivered" },
      select: { items: { select: { quantity: true, unitCommissionAmount: true } } },
    });
  },

  async findDeliveredOrderItemsSince(since: Date) {
    return prisma.order.findMany({
      where:  { status: "delivered", createdAt: { gte: since } },
      select: { items: { select: { quantity: true, unitCommissionAmount: true } } },
    });
  },

  async findOrdersSince(since: Date) {
    return prisma.order.findMany({
      where:  { createdAt: { gte: since } },
      select: { id: true, shopId: true, status: true, createdAt: true },
    });
  },

  async findUnreadInventoryNotifications() {
    return prisma.notification.findMany({
      where: {
        referenceType: "inventory",
        readAt: null,
      },
      select: {
        id: true,
        shopId: true,
        title: true,
        message: true,
        type: true,
        createdAt: true,
      },
    });
  },

  async findStuckOrders(stuckBefore: Date) {
    return prisma.order.findMany({
      where: {
        status: { in: ["new", "accepted", "preparing"] },
        createdAt: { lte: stuckBefore },
      },
      select: {
        id: true,
        shopId: true,
        createdAt: true,
        status: true,
        shop: { select: { profile: { select: { shopName: true } } } },
      },
      orderBy: { createdAt: "asc" },
      take: 20,
    });
  },

  async findDeliveredOrdersWithItemDates() {
    return prisma.order.findMany({
      where:  { status: "delivered" },
      select: {
        createdAt: true,
        items: { select: { quantity: true, unitCommissionAmount: true } },
      },
      orderBy: { createdAt: "asc" },
    });
  },
};
