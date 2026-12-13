// src/admin/notifications/notifications.repository.ts
//
// Data-access layer for admin-level notification listing.

import { prisma } from "../../config/prisma.js";

export const AdminNotificationsRepository = {
  async markAsRead(notificationId: string) {
    return prisma.notification.update({
      where: { id: notificationId, customerId: null },
      data:  { readAt: new Date() },
    });
  },

  async markAllAsRead() {
    return prisma.notification.updateMany({
      where: { customerId: null, readAt: null },
      data:  { readAt: new Date() },
    });
  },

  async findMany(opts: { unreadOnly: boolean; limit: number }) {
    return prisma.notification.findMany({
      where: { customerId: null, ...(opts.unreadOnly && { readAt: null }) },
      select: {
        id: true,
        title: true,
        message: true,
        type: true,
        createdAt: true,
        readAt: true,
        referenceId: true,
        referenceType: true,
        shopId: true,
        shop: {
          select: {
            profile: { select: { shopName: true } },
          },
        },
      },
      orderBy: opts.unreadOnly
        ? [{ readAt: "asc" as const }, { createdAt: "desc" as const }]
        : [{ createdAt: "desc" as const }],
      take: opts.limit,
    });
  },
};
