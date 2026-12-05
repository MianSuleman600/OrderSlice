// src/features/notifications/notifications.service.ts
//
// Business logic layer — delegates DB access to the repository.

import { NotificationsRepository } from "./notifications.repository.js";
import { withImage } from "../Upload/media.view.js";
import { AppError } from "../../utils/AppError.js";
import type { GetNotificationsQueryDTO } from "./notifications.schema.js";

class NotificationsService {
  async getNotifications(shopId: string, query: GetNotificationsQueryDTO) {
    const notifications = await NotificationsRepository.findMany({
      shopId,
      unreadOnly:  query.unreadOnly  ?? false,
      unreadFirst: query.unreadFirst ?? false,
      limit:       query.limit,
    });
    return notifications.map(withImage);
  }

  async markAsRead(shopId: string, notificationId: string) {
    const notification = await NotificationsRepository.findById(shopId, notificationId);

    if (!notification) throw new AppError("Notification not found", 404);
    if (notification.readAt) return true;

    await NotificationsRepository.markAsRead(notificationId);
    return true;
  }

  async markAllAsRead(shopId: string) {
    await NotificationsRepository.markAllAsRead(shopId);
    return true;
  }

  async getUnreadCount(shopId: string) {
    return NotificationsRepository.countUnread(shopId);
  }
}

export default new NotificationsService();
