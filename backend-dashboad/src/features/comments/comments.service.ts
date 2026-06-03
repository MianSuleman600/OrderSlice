import { CommentsRepository } from "./comments.repository.js";
import { AppError } from "../../utils/AppError.js";
import type { CreateCommentDTO } from "./comments.schema.js";

export const CommentsService = {
  /**
   * List comments for a single order, or — when no orderId is given — the most
   * recent comments across the whole shop. Always scoped by shopId.
   */
  async listComments(shopId: string, orderId?: string) {
    if (orderId) {
      // Don't leak existence of another shop's order: validate ownership first.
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
   * authorType is always "shop" here — customer comments come from the
   * customer-app and are out of scope for this owner endpoint.
   */
  async createComment(
    shopId: string,
    data: CreateCommentDTO,
    authorName: string | null,
  ) {
    const owned = await CommentsRepository.orderBelongsToShop(data.orderId, shopId);
    if (!owned) throw new AppError("Order not found", 404);

    return CommentsRepository.create({
      shopId,
      orderId: data.orderId,
      authorType: "shop",
      authorName: authorName ?? null,
      message: data.message,
    });
  },
};
