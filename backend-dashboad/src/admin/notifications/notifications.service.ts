// src/admin/notifications/notifications.service.ts
//
// Business logic layer — delegates DB access to the repository.

import { AdminNotificationsRepository } from "./notifications.repository.js";
import CustomerNotificationsService from "../../customer/notifications/notifications.service.js";
import type { AdminNotificationsQueryDTO, AdminBroadcastDTO } from "./notifications.schema.js";

class AdminNotificationsService {
  async markAsRead(notificationId: string) {
    return AdminNotificationsRepository.markAsRead(notificationId);
  }

  async markAllAsRead() {
    return AdminNotificationsRepository.markAllAsRead();
  }

  async listNotifications(query: AdminNotificationsQueryDTO) {
    const notifications = await AdminNotificationsRepository.findMany({
      unreadOnly: query.unreadOnly ?? false,
      limit: query.limit,
    });

    return notifications.map((notification) => ({
      id: notification.id,
      title: notification.title,
      message: notification.message,
      type: notification.type,
      createdAt: notification.createdAt.toISOString(),
      readAt: notification.readAt?.toISOString() ?? null,
      referenceId: notification.referenceId,
      referenceType: notification.referenceType,
      shopId: notification.shopId,
      shopName: notification.shop?.profile?.shopName ?? "Unnamed shop",
    }));
  }

  async broadcast(data: AdminBroadcastDTO) {
    const results: Record<string, unknown> = {};

    if (data.target === "customers" || data.target === "all") {
      results.customers = await CustomerNotificationsService.broadcastToAllCustomers(
        data.title, data.message, data.imageUrl, data.deepLink,
      );
    }

    if (data.target === "owners" || data.target === "all") {
      results.owners = await CustomerNotificationsService.broadcastToAllOwners(
        data.title, data.message, data.imageUrl, data.deepLink,
      );
    }

    return results;
  }
}

export default new AdminNotificationsService();
