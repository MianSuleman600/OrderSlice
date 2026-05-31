// src/customer/notifications/notifications.repository.ts

import { prisma } from "../../config/prisma.js";

export const CustomerNotificationsRepository = {
  async findMany(customerId: string, limit: number, offset: number) {
    return prisma.notification.findMany({
      where: { customerId },
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
      include: {
        shop: {
          select: {
            profile: {
              select: { shopName: true, logoUrl: true },
            },
          },
        },
      },
    });
  },

  async countAll(customerId: string) {
    return prisma.notification.count({ where: { customerId } });
  },

  async countUnread(customerId: string) {
    return prisma.notification.count({ where: { customerId, readAt: null } });
  },

  async findById(customerId: string, id: string) {
    return prisma.notification.findFirst({
      where: { id, customerId },
      select: { id: true, readAt: true },
    });
  },

  async markAsRead(id: string) {
    return prisma.notification.update({
      where: { id },
      data: { readAt: new Date() },
    });
  },

  async markAllAsRead(customerId: string) {
    return prisma.notification.updateMany({
      where: { customerId, readAt: null },
      data: { readAt: new Date() },
    });
  },

  // ── Device Tokens ─────────────────────────────────────────────────────

  async findDeviceToken(customerId: string, token: string) {
    return prisma.deviceToken.findUnique({
      where: { customerId_token: { customerId, token } },
    });
  },

  async upsertDeviceToken(customerId: string, token: string, platform: string) {
    return prisma.deviceToken.upsert({
      where: { customerId_token: { customerId, token } },
      create: { customerId, token, platform },
      update: { platform, updatedAt: new Date() },
    });
  },

  async deleteDeviceToken(customerId: string, token: string) {
    return prisma.deviceToken.deleteMany({
      where: { customerId, token },
    });
  },

  async deleteInvalidTokens(tokens: string[]) {
    return prisma.deviceToken.deleteMany({
      where: { token: { in: tokens } },
    });
  },

  async findTokensByCustomerIds(customerIds: string[]) {
    return prisma.deviceToken.findMany({
      where: { customerId: { in: customerIds } },
    });
  },
};
