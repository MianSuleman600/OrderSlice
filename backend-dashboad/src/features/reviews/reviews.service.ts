import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { ReviewsRepository } from "./reviews.repository.js";

class ReviewService {
  async createReview(orderId: string, customerId: string, data: { rating: number; comment?: string }) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, customerId: true, shopId: true, status: true },
    });

    if (!order) throw new AppError("Order not found", 404);
    if (order.customerId !== customerId) throw new AppError("You can only review your own orders", 403);
    if (order.status !== "delivered") throw new AppError("You can only review delivered orders", 400);

    const existing = await ReviewsRepository.findByOrderAndCustomer(orderId, customerId);
    if (existing) throw new AppError("You have already reviewed this order", 409);

    const review = await ReviewsRepository.create({
      rating: data.rating,
      ...(data.comment != null ? { comment: data.comment } : {}),
      order: { connect: { id: orderId } },
      shop: { connect: { id: order.shopId } },
      customer: { connect: { id: customerId } },
    });

    // Update shop rating stats
    const stats = await ReviewsRepository.getRatingStats(order.shopId);
    await prisma.shopProfile.update({
      where: { shopId: order.shopId },
      data: {
        avgRating: Math.round(stats.average * 10) / 10,
        totalReviews: stats.total,
      },
    });

    return review;
  }

  async getShopReviews(shopId: string, page = 1, limit = 10) {
    return ReviewsRepository.findByShop(shopId, page, limit);
  }

  async getCustomerReview(orderId: string, customerId: string) {
    return ReviewsRepository.findByOrderAndCustomer(orderId, customerId);
  }

  async getShopRatingStats(shopId: string) {
    return ReviewsRepository.getRatingStats(shopId);
  }
}

export default new ReviewService();
