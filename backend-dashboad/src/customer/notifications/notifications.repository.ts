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
        imageAsset: true,
        shop: {
          select: {
            profile: {
              select: { shopName: true, logoUrl: true, logoAsset: true },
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

  // ── Notification preferences ───────────────────────────────────────────

  async getPreferences(customerId: string) {
    return prisma.customer.findUnique({
      where: { id: customerId },
      select: { notifyOrderUpdates: true, notifyPromotions: true },
    });
  },

  async updatePreferences(
    customerId: string,
    data: { notifyOrderUpdates?: boolean; notifyPromotions?: boolean },
  ) {
    return prisma.customer.update({
      where: { id: customerId },
      data,
      select: { notifyOrderUpdates: true, notifyPromotions: true },
    });
  },

  /** Of the given customers, return only those who still accept promotions. */
  async filterPromoOptIn(customerIds: string[]) {
    const rows = await prisma.customer.findMany({
      where: { id: { in: customerIds }, notifyPromotions: true },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  },
};
