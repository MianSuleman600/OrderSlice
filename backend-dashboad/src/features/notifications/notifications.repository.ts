// src/features/notifications/notifications.repository.ts
//
// Data access layer for notifications — isolates all Prisma queries
// so the service layer deals only with business logic.

import { prisma } from "../../config/prisma.js";
import type { NotificationType } from "../orders/orders.enums.js";

export interface NotificationFilters {
  shopId:      string;
  unreadOnly:  boolean;
  unreadFirst: boolean;
  limit:       number;
}

export const NotificationsRepository = {
  async findMany(filters: NotificationFilters) {
    const { shopId, unreadOnly, unreadFirst, limit } = filters;

    return prisma.notification.findMany({
      where: {
        shopId,
        customerId: null,
        ...(unreadOnly ? { readAt: null } : {}),
      },
      orderBy: unreadFirst
        ? [{ readAt: "asc" }, { createdAt: "desc" }]
        : [{ createdAt: "desc" }],
      take: limit,
      include: { imageAsset: true },
    });
  },

  async findById(shopId: string, notificationId: string) {
    return prisma.notification.findFirst({
      where:  { id: notificationId, shopId, customerId: null },
      select: { id: true, readAt: true },
    });
  },

  async markAsRead(notificationId: string) {
    return prisma.notification.update({
      where: { id: notificationId },
      data:  { readAt: new Date() },
    });
  },

  async markAllAsRead(shopId: string) {
    return prisma.notification.updateMany({
      where: { shopId, customerId: null, readAt: null },
      data:  { readAt: new Date() },
    });
  },

  async create(data: {
    shopId?:        string;
    customerId?:    string;
    title:          string;
    message:        string;
    type:           NotificationType;
    referenceId?:   string;
    referenceType?: string;
    deepLink?:      string;
  }) {
    return prisma.notification.create({ data });
  },

  async deleteOlderThan(cutoffDate: Date) {
    return prisma.notification.deleteMany({
      where: {
        readAt: { not: null, lt: cutoffDate },
      },
    });
  },

  async countUnread(shopId: string) {
    return prisma.notification.count({
      where: { shopId, customerId: null, readAt: null },
    });
  },
};
