import { z } from "zod";

export const listShopsQuerySchema = z.object({
  search:      z.string().max(200).optional(),
  cuisineType: z.string().max(100).optional(),
});

export const shopSlugParamsSchema = z.object({
  slug: z.string().min(1, "slug is required"),
});

export const shopIdParamsSchema = z.object({
  shopId: z.string().uuid("shopId must be a valid UUID"),
});
