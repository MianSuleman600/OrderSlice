// src/customer/notifications/notifications.service.ts

import { CustomerNotificationsRepository } from "./notifications.repository.js";
import { AppError } from "../../utils/AppError.js";
import { sendPushNotification } from "../../services/firebase-admin.js";
import { prisma } from "../../config/prisma.js";
import { emitNewNotification } from "../../core/realtime/notificationEmitter.js";
import { ShopDeviceTokensRepository } from "../../features/notifications/shop-device-tokens.repository.js";
import type { ListNotificationsQueryDTO } from "./notifications.schema.js";

class CustomerNotificationsService {
  async getNotifications(customerId: string, query: ListNotificationsQueryDTO) {
    const [notifications, total, unreadCount] = await Promise.all([
      CustomerNotificationsRepository.findMany(customerId, query.limit, query.offset),
      CustomerNotificationsRepository.countAll(customerId),
      CustomerNotificationsRepository.countUnread(customerId),
    ]);

    return {
      notifications: notifications.map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        type: n.type,
        imageUrl: n.imageUrl,
        deepLink: n.deepLink,
        readAt: n.readAt?.toISOString() ?? null,
        createdAt: n.createdAt.toISOString(),
        shopName: n.shop?.profile?.shopName ?? null,
        shopLogoUrl: n.shop?.profile?.logoUrl ?? null,
      })),
      total,
      unreadCount,
    };
  }

  async markAsRead(customerId: string, id: string) {
    const notification = await CustomerNotificationsRepository.findById(customerId, id);
    if (!notification) throw new AppError("Notification not found", 404);
    if (notification.readAt) return true;
    await CustomerNotificationsRepository.markAsRead(id);
    return true;
  }

  async markAllAsRead(customerId: string) {
    await CustomerNotificationsRepository.markAllAsRead(customerId);
  }

  async getUnreadCount(customerId: string) {
    return CustomerNotificationsRepository.countUnread(customerId);
  }

  // ── Device Token Management ────────────────────────────────────────────

  async registerToken(customerId: string, token: string, platform: string) {
    await CustomerNotificationsRepository.upsertDeviceToken(customerId, token, platform);
    return { registered: true };
  }

  async unregisterToken(customerId: string, token: string) {
    await CustomerNotificationsRepository.deleteDeviceToken(customerId, token);
    return { unregistered: true };
  }

  // ── Notification preferences ──────────────────────────────────────────

  async getPreferences(customerId: string) {
    const prefs = await CustomerNotificationsRepository.getPreferences(customerId);
    // Sensible defaults if the row somehow lacks them.
    return {
      notifyOrderUpdates: prefs?.notifyOrderUpdates ?? true,
      notifyPromotions: prefs?.notifyPromotions ?? true,
    };
  }

  async updatePreferences(
    customerId: string,
    data: { notifyOrderUpdates?: boolean; notifyPromotions?: boolean },
  ) {
    return CustomerNotificationsRepository.updatePreferences(customerId, data);
  }

  // ── Order Status: Notify customer ─────────────────────────────────────

  async sendOrderStatusToCustomer(
    shopId: string,
    customerId: string,
    orderId: string,
    status: string,
    message?: string,
  ) {
    const statusLabels: Record<string, { title: string; type: string; emoji: string }> = {
      new:        { title: "Order Placed 📝",        type: "info",    emoji: "📝" },
      accepted:   { title: "Order Accepted 🎉",      type: "success", emoji: "🎉" },
      rejected:   { title: "Order Rejected ⛔",      type: "error",   emoji: "⛔" },
      preparing:  { title: "Preparing Your Order 👨‍🍳", type: "info",  emoji: "👨‍🍳" },
      ready:      { title: "Order Ready! 🛵",         type: "success", emoji: "🛵" },
      dispatched: { title: "Order Dispatched 🚀",    type: "info",    emoji: "🚀" },
      delivered:  { title: "Order Delivered ✅",     type: "success", emoji: "✅" },
      cancelled:  { title: "Order Cancelled ❌",     type: "error",   emoji: "❌" },
    };

    const label = statusLabels[status] ?? { title: `Order ${status}`, type: "info", emoji: "" };
    const orderRef = `#${orderId.slice(-6).toUpperCase()}`;
    const notificationTitle = label.title;
    const notificationMessage = message ?? `Your order ${orderRef} has been ${status}.`;

    try {
      const created = await prisma.notification.create({
        data: {
          shopId,
          customerId,
          title: notificationTitle,
          message: notificationMessage,
          type: label.type as any,
          referenceId: orderId,
          referenceType: "order",
          deepLink: `/orders/${orderId}`,
        },
      });

      emitNewNotification(null, customerId, {
        id: created.id,
        title: notificationTitle,
        message: notificationMessage,
        type: label.type,
        referenceId: orderId,
        referenceType: "order",
        deepLink: `/orders/${orderId}`,
        readAt: null,
        createdAt: (created.createdAt ?? new Date()).toISOString(),
      });

      // The in-app notification is always recorded; the DEVICE push respects
      // the customer's order-update preference.
      const prefs = await CustomerNotificationsRepository.getPreferences(customerId);
      if (prefs?.notifyOrderUpdates === false) return;

      const tokens = await CustomerNotificationsRepository.findTokensByCustomerIds([customerId]);
      if (tokens.length > 0) {
        const result = await sendPushNotification(
          tokens.map((t) => t.token),
          {
            title: notificationTitle,
            body: notificationMessage,
            data: { type: "order_status", orderId, status, deepLink: `/orders/${orderId}` },
          },
        );

        if (result.invalidTokens.length > 0) {
          await CustomerNotificationsRepository.deleteInvalidTokens(result.invalidTokens);
        }
      }
    } catch (err) {
      console.error(`[Notifications] Failed to notify customer ${customerId} about order ${orderId}:`, err);
    }
  }

  // ── Owner: Send to customers of a shop ─────────────────────────────────

  async sendToCustomersOfShop(
    shopId: string,
    title: string,
    message: string,
    imageUrl?: string,
    deepLink?: string,
  ) {
    // Get all customers who have saved this shop
    const savedShops = await prisma.savedShop.findMany({
      where: { shopId },
      select: { customerId: true },
    });

    const savedCustomerIds = [...new Set(savedShops.map((s) => s.customerId))];
    // Promotions respect the customer's opt-out preference.
    const customerIds = await CustomerNotificationsRepository.filterPromoOptIn(savedCustomerIds);
    if (customerIds.length === 0) return { sent: 0, totalCustomers: 0 };

    // Create notification in DB for each customer
    const notificationData = customerIds.map((customerId) => ({
      shopId,
      customerId,
      title,
      message,
      type: "info" as const,
      imageUrl: imageUrl ?? null,
      deepLink: deepLink ?? null,
    }));

    await prisma.notification.createMany({ data: notificationData });

    // Emit socket event to each customer who is currently online
    const socketPayload = {
      id: `promo-${shopId}-${Date.now()}`,
      title,
      message,
      type: "info" as const,
      referenceId: shopId,
      referenceType: "promotional",
      deepLink: deepLink ?? null,
      readAt: null,
      createdAt: new Date().toISOString(),
    };
    for (const customerId of customerIds) {
      emitNewNotification(null, customerId, socketPayload);
    }

    // Send push notifications to all device tokens
    const tokens = await CustomerNotificationsRepository.findTokensByCustomerIds(customerIds);
    const result = await sendPushNotification(
      tokens.map((t) => t.token),
      { title, body: message, imageUrl, data: { type: "promotional", deepLink: deepLink ?? "" } },
    );

    if (result.invalidTokens.length > 0) {
      await CustomerNotificationsRepository.deleteInvalidTokens(result.invalidTokens);
    }

    return { sent: result.success, totalCustomers: customerIds.length, failed: result.failure };
  }

  // ── Admin: Broadcast to all customers ──────────────────────────────────

  async broadcastToAllCustomers(
    title: string,
    message: string,
    imageUrl?: string,
    deepLink?: string,
  ) {
    // Only customers who still accept promotions (respect opt-out).
    const customers = await prisma.customer.findMany({
      where: { notifyPromotions: true },
      select: { id: true },
    });

    const customerIds = customers.map((c) => c.id);
    if (customerIds.length === 0) return { sent: 0, totalCustomers: 0 };

    // Create notification + emit socket in batches
    const batchSize = 1000;
    const broadcastCreatedAt = new Date().toISOString();
    const socketPayload = {
      id: `broadcast-${Date.now()}`,
      title,
      message,
      type: "info" as const,
      referenceId: null,
      referenceType: "broadcast",
      deepLink: deepLink ?? null,
      readAt: null,
      createdAt: broadcastCreatedAt,
    };

    for (let i = 0; i < customerIds.length; i += batchSize) {
      const batch = customerIds.slice(i, i + batchSize);
      const notificationData = batch.map((customerId) => ({
        shopId: null,
        customerId,
        title,
        message,
        type: "info" as const,
        imageUrl: imageUrl ?? null,
        deepLink: deepLink ?? null,
      }));
      await prisma.notification.createMany({ data: notificationData });

      // Emit to each online customer in this batch
      for (const customerId of batch) {
        emitNewNotification(null, customerId, socketPayload);
      }
    }

    // Send push to all device tokens
    const tokens = await CustomerNotificationsRepository.findTokensByCustomerIds(customerIds);
    const result = await sendPushNotification(
      tokens.map((t) => t.token),
      { title, body: message, imageUrl, data: { type: "broadcast", deepLink: deepLink ?? "" } },
    );

    if (result.invalidTokens.length > 0) {
      await CustomerNotificationsRepository.deleteInvalidTokens(result.invalidTokens);
    }

    return { sent: result.success, totalCustomers: customerIds.length, failed: result.failure };
  }

  // ── Admin: Broadcast to all shop owners ────────────────────────────────

  async broadcastToAllOwners(
    title: string,
    message: string,
    imageUrl?: string,
    deepLink?: string,
  ) {
    const owners = await prisma.profile.findMany({
      where: { user: { role: "owner" } },
      select: { id: true, shops: { select: { id: true } } },
    });

    if (owners.length === 0) return { sent: 0, totalOwners: 0 };

    const shopIds: string[] = [];

    for (const owner of owners) {
      if (!owner.shops) continue;
      const shopId = owner.shops.id;
      shopIds.push(shopId);

      const created = await prisma.notification.create({
        data: {
          shopId,
          title,
          message,
          type: "info",
          imageUrl: imageUrl ?? null,
          deepLink: deepLink ?? null,
        },
      });

      emitNewNotification(shopId, null, {
        id: created.id,
        title,
        message,
        type: "info",
        referenceId: null,
        referenceType: "broadcast",
        deepLink: deepLink ?? null,
        readAt: null,
        createdAt: (created.createdAt ?? new Date()).toISOString(),
      });
    }

    // Send FCM push to all registered owner device tokens
    let pushSent = 0;
    let pushFailed = 0;
    if (shopIds.length > 0) {
      const tokenRows = await ShopDeviceTokensRepository.findByShopIds(shopIds);
      if (tokenRows.length > 0) {
        const result = await sendPushNotification(
          tokenRows.map((t) => t.token),
          { title, body: message, imageUrl, data: { type: "owner_broadcast", deepLink: deepLink ?? "" } },
        );
        pushSent = result.success;
        pushFailed = result.failure;
        if (result.invalidTokens.length > 0) {
          await ShopDeviceTokensRepository.deleteInvalid(result.invalidTokens);
        }
      }
    }

    return { sent: pushSent, totalOwners: owners.length, failed: pushFailed };
  }
}

export default new CustomerNotificationsService();
