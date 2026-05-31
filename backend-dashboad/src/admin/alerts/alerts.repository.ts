// src/admin/alerts/alerts.repository.ts
//
// Data-access layer for admin alerts.

import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";

export const AdminAlertsRepository = {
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
    });
  },

  async findInventoryNotifications() {
    return prisma.notification.findMany({
      where: {
        referenceType: "inventory",
        readAt: null,
        type: { in: ["warning", "error"] },
      },
      select: {
        id: true,
        shopId: true,
        title: true,
        message: true,
        type: true,
      },
    });
  },

  async findPausedShops(pausedBefore: Date) {
    return prisma.shop.findMany({
      where: {
        status: "active",
        isAcceptingOrders: false,
        OR: [{ ordersPausedAt: null }, { ordersPausedAt: { lte: pausedBefore } }],
      },
      select: {
        id: true,
        ordersPausedAt: true,
        profile: { select: { shopName: true } },
      },
    });
  },

  async findOpenAlerts() {
    return prisma.adminAlert.findMany({
      where: {
        status: { in: ["open", "acknowledged"] },
        type: { in: ["stuck_order", "low_stock", "orders_paused"] },
      },
      select: {
        id: true,
        type: true,
        shopId: true,
        sourceRefType: true,
        sourceRefId: true,
      },
    });
  },

  async createAlert(data: Prisma.AdminAlertCreateInput) {
    return prisma.adminAlert.create({ data });
  },

  async updateAlert(alertId: string, data: Prisma.AdminAlertUpdateInput) {
    return prisma.adminAlert.update({ where: { id: alertId }, data });
  },

  async findAlerts(where: Prisma.AdminAlertWhereInput, limit: number) {
    return prisma.adminAlert.findMany({
      where,
      select: {
        id: true,
        type: true,
        severity: true,
        status: true,
        title: true,
        message: true,
        sourceRefId: true,
        sourceRefType: true,
        firstTriggeredAt: true,
        lastTriggeredAt: true,
        acknowledgedAt: true,
        resolvedAt: true,
        shopId: true,
        Shop: {
          select: {
            profile: { select: { shopName: true } },
          },
        },
      },
      orderBy: [{ severity: "desc" }, { lastTriggeredAt: "desc" }],
      take: limit,
    });
  },

  async findAlertById(alertId: string) {
    return prisma.adminAlert.findUnique({
      where: { id: alertId },
      select: { acknowledgedAt: true },
    });
  },
};
