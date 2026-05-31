import { z } from "zod";

export const redeemPointsSchema = z.object({
  shopId:  z.string().uuid("shopId must be a valid UUID"),
  points:  z.number().int().positive("points must be a positive integer"),
  rewardId: z.string().min(1, "rewardId is required"),
  orderId: z.string().uuid("orderId must be a valid UUID").optional(),
});

export const balanceQuerySchema = z.object({
  shopId: z.string().uuid("shopId must be a valid UUID"),
});
