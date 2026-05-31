import type { Request, Response } from "express";
import reviewService from "./reviews.service.js";
import { getCustomerId } from "../../customer/helpers.js";
import { createReviewSchema, shopReviewsQuerySchema } from "./reviews.schema.js";

export async function createReview(req: Request, res: Response) {
  const { orderId } = req.params as { orderId: string };
  const parsed = createReviewSchema.parse(req.body);
  const data = { rating: parsed.rating, ...(parsed.comment ? { comment: parsed.comment } : {}) };
  const review = await reviewService.createReview(orderId, getCustomerId(req), data);
  res.status(201).json({ success: true, data: { review } });
}

export async function getMyReview(req: Request, res: Response) {
  const { orderId } = req.params as { orderId: string };
  const review = await reviewService.getCustomerReview(orderId, getCustomerId(req));
  res.json({ success: true, data: { review } });
}

export async function getShopReviews(req: Request, res: Response) {
  const { shopId } = req.params as { shopId: string };
  const { page, limit } = shopReviewsQuerySchema.parse(req.query);
  const result = await reviewService.getShopReviews(shopId, page, limit);
  res.json({ success: true, data: result });
}

export async function getShopRatingStats(req: Request, res: Response) {
  const { shopId } = req.params as { shopId: string };
  const stats = await reviewService.getShopRatingStats(shopId);
  res.json({ success: true, data: { stats } });
}
