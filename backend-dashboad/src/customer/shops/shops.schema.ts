import { z } from "zod";

export const listShopsQuerySchema = z.object({
  search:      z.string().max(200).optional(),
  cuisineType: z.string().max(100).optional(),
  limit:       z.coerce.number().int().min(1).max(50).default(20),
  offset:      z.coerce.number().int().min(0).default(0),
});

export const shopSlugParamsSchema = z.object({
  slug: z.string().min(1, "slug is required"),
});

export const shopIdParamsSchema = z.object({
  shopId: z.string().uuid("shopId must be a valid UUID"),
});
