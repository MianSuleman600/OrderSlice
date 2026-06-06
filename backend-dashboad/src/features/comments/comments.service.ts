import { CommentsRepository } from "./comments.repository.js";
import { AppError } from "../../utils/AppError.js";
import type { CreateCommentDTO } from "./comments.schema.js";
import { emitNewComment } from "../../core/realtime/commentEmitter.js";
import { emitNewNotification } from "../../core/realtime/notificationEmitter.js";
import { NotificationsRepository } from "../notifications/notifications.repository.js";
import { NotificationType } from "../orders/orders.enums.js";

export const CommentsService = {
  /**
   * List comments for a single order, or — when no orderId is given — the most
   * recent comments across the whole shop. Always scoped by shopId.
   */
  async listComments(shopId: string, orderId?: string) {
    if (orderId) {
      const owned = await CommentsRepository.orderBelongsToShop(orderId, shopId);
      if (!owned) throw new AppError("Order not found", 404);
      return CommentsRepository.findManyByOrder(shopId, orderId);
    }
    return CommentsRepository.findRecentByShop(shopId);
  },

  /** Recent comments across the shop (used by the history view). */
  async getHistory(shopId: string) {
    return CommentsRepository.findRecentByShop(shopId);
  },

  /**
   * Create a shop-authored comment on an order owned by the shop.
   * Emits a real-time socket event so the customer sees it immediately.
   */
  async createComment(
    shopId: string,
    data: CreateCommentDTO,
    authorName: string | null,
  ) {
    const owned = await CommentsRepository.orderBelongsToShop(data.orderId, shopId);
    if (!owned) throw new AppError("Order not found", 404);

    const comment = await CommentsRepository.create({
      shopId,
      orderId: data.orderId,
      authorType: "shop",
      authorName: authorName ?? null,
      message: data.message,
    });

    const { customerId } = await CommentsRepository.getOrderCustomer(data.orderId) ?? {};

    if (customerId) {
      const deepLink = `/orders/${data.orderId}`;
      const notification = await NotificationsRepository.create({
        customerId,
        title: "Shop replied to your order",
        message: data.message.length > 120 ? `${data.message.slice(0, 120)}...` : data.message,
        type: NotificationType.info,
        referenceId: data.orderId,
        referenceType: "order",
        deepLink,
      });

      emitNewNotification(null, customerId, {
        id: notification.id,
        title: notification.title,
        message: notification.message,
        type: notification.type,
        referenceId: notification.referenceId ?? null,
        referenceType: notification.referenceType ?? null,
        deepLink: notification.deepLink ?? null,
        readAt: null,
        createdAt: notification.createdAt.toISOString(),
      });
    }

    emitNewComment(shopId, customerId ?? null, {
      ...comment,
      createdAt: comment.createdAt.toISOString(),
    });

    return comment;
  },

  /**
   * Create a customer-authored comment on an order.
   * Validates the customer owns the order before allowing.
   * Creates a notification for the shop owner and emits a socket event.
   */
  async createCustomerComment(
    shopId: string,
    orderId: string,
    customerId: string,
    message: string,
    authorName: string | null,
  ) {
    const owned = await CommentsRepository.orderBelongsToShopByCustomer(orderId, customerId);
    if (!owned) throw new AppError("Order not found", 404);

    const comment = await CommentsRepository.create({
      shopId,
      orderId,
      authorType: "customer",
      authorName: authorName ?? null,
      message,
    });

    const deepLink = `/dashboard/orders/${orderId}`;
    const notification = await NotificationsRepository.create({
      shopId,
      title: "New comment from customer",
      message: message.length > 120 ? `${message.slice(0, 120)}...` : message,
      type: NotificationType.info,
      referenceId: orderId,
      referenceType: "order",
      deepLink,
    });

    emitNewNotification(shopId, null, {
      id: notification.id,
      title: notification.title,
      message: notification.message,
      type: notification.type,
      referenceId: notification.referenceId ?? null,
      referenceType: notification.referenceType ?? null,
      deepLink: notification.deepLink ?? null,
      readAt: null,
      createdAt: notification.createdAt.toISOString(),
    });

    emitNewComment(shopId, customerId, {
      ...comment,
      createdAt: comment.createdAt.toISOString(),
    });

    return comment;
  },
};
