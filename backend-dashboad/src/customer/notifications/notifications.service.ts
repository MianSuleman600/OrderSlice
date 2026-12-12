// src/customer/notifications/notifications.service.ts

import { CustomerNotificationsRepository } from "./notifications.repository.js";
import { AppError } from "../../utils/AppError.js";
import { sendPushNotification, type PushPayload } from "../../services/firebase-admin.js";
import { attachAsset, getUsableAsset } from "../../features/Upload/media.attach.js";
import { describeImage } from "../../features/Upload/media.view.js";
import { ALLOWED_FOLDERS } from "../../features/Upload/media.config.js";
import { mediaUrl } from "../../features/Upload/media.url.js";
import { prisma } from "../../config/prisma.js";
import { emitNewNotification } from "../../core/realtime/notificationEmitter.js";
import { ShopDeviceTokensRepository } from "../../features/notifications/shop-device-tokens.repository.js";
import type { ListNotificationsQueryDTO } from "./notifications.schema.js";

async function sendCustomerPush(tokens: { token: string; platform: string }[], payload: PushPayload) {
  const web = tokens.filter(row => row.platform === "web").map(row => row.token);
  const native = tokens.filter(row => row.platform !== "web").map(row => row.token);
  const results = await Promise.all([
    ...(web.length ? [sendPushNotification(web, payload, { customerWeb: true })] : []),
    ...(native.length ? [sendPushNotification(native, payload)] : []),
  ]);
  return {
    success: results.reduce((sum, result) => sum + result.success, 0),
    failure: results.reduce((sum, result) => sum + result.failure, 0),
    invalidTokens: results.flatMap(result => result.invalidTokens),
  };
}

class CustomerNotificationsService {
  async getNotifications(customerId: string, query: ListNotificationsQueryDTO) {
    const [notifications, total, unreadCount] = await Promise.all([
      CustomerNotificationsRepository.findMany(customerId, query.limit, query.offset, query.unread),
      query.unread ? Promise.resolve(null) : CustomerNotificationsRepository.countAll(customerId),
      CustomerNotificationsRepository.countUnread(customerId),
    ]);

    return {
      notifications: notifications.map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        type: n.type,
        imageUrl: n.imageUrl,
        imageAssetId: n.imageAssetId,
        image: describeImage(n.imageUrl, n.imageAsset),
        deepLink: n.deepLink,
        readAt: n.readAt?.toISOString() ?? null,
        createdAt: n.createdAt.toISOString(),
        shopName: n.shop?.profile?.shopName ?? null,
        shopLogoUrl: n.shop?.profile?.logoUrl ?? null,
        shopLogo: describeImage(n.shop?.profile?.logoUrl, n.shop?.profile?.logoAsset),
      })),
      total: total ?? unreadCount,
      unreadCount,
    };
  }

  async markAsRead(customerId: string, id: string) {
    const notification = await CustomerNotificationsRepository.findById(customerId, id);
    if (!notification) throw new AppError("Notification not found", 404);
    if (notification.readAt) return true;
    await CustomerNotificationsRepository.markAsRead(customerId, id);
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
        const result = await sendCustomerPush(
          tokens,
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
    imageAssetId?: string,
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
    const owner = imageAssetId ? {
      assetId: imageAssetId, ownerType: "SHOP" as const, ownerId: shopId,
      allowedFolders: ALLOWED_FOLDERS,
    } : null;
    if (customerIds.length === 0) {
      if (owner) await prisma.$transaction(tx => getUsableAsset(tx, owner));
      return { sent: 0, totalCustomers: 0 };
    }

    const { image, created } = await prisma.$transaction(async tx => {
      const asset = owner ? await attachAsset(tx, owner) : null;
      const url = asset ? mediaUrl(asset.baseKey, asset.width) : null;
      const created = await tx.notification.createManyAndReturn({ data: customerIds.map(customerId => ({
        shopId, customerId, title, message, type: "info", imageAssetId: asset?.id,
        imageUrl: url, deepLink: deepLink ?? null,
      })), select: { id: true, customerId: true, createdAt: true } });
      return { created, image: { imageAssetId: asset?.id, imageUrl: url, image: describeImage(url, asset) } };
    });

    // Emit socket event to each customer who is currently online
    const socketPayload = {
      title,
      message,
      type: "info" as const,
      ...image,
      referenceId: shopId,
      referenceType: "promotional",
      deepLink: deepLink ?? null,
      readAt: null,
    };
    for (const row of created) {
      emitNewNotification(null, row.customerId, { ...socketPayload, id: row.id, createdAt: row.createdAt.toISOString() });
    }

    // Send push notifications to all device tokens
    const tokens = await CustomerNotificationsRepository.findTokensByCustomerIds(customerIds);
    const result = await sendCustomerPush(
      tokens,
      { title, body: message, imageUrl: image.imageUrl ?? undefined, data: { type: "promotional", deepLink: deepLink ?? "" } },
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
    const socketPayload = {
      title,
      message,
      type: "info" as const,
      referenceId: null,
      referenceType: "broadcast",
      deepLink: deepLink ?? null,
      readAt: null,
      imageUrl: imageUrl ?? null,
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
      const created = await prisma.notification.createManyAndReturn({ data: notificationData, select: { id: true, customerId: true, createdAt: true } });

      // Emit to each online customer in this batch
      for (const row of created) {
        emitNewNotification(null, row.customerId, { ...socketPayload, id: row.id, createdAt: row.createdAt.toISOString() });
      }
    }

    // Send push to all device tokens
    const tokens = await CustomerNotificationsRepository.findTokensByCustomerIds(customerIds);
    const result = await sendCustomerPush(
      tokens,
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
