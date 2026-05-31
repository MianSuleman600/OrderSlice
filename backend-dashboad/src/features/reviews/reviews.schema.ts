import { z } from "zod";

export const createReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
});

export const reviewParamsSchema = z.object({
  orderId: z.string().uuid("orderId must be a valid UUID"),
  shopId: z.string().uuid("shopId must be a valid UUID").optional(),
});

export const shopReviewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
