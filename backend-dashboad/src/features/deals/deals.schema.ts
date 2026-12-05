import { z } from "zod";
import { legacyImageUrlField, mediaAssetIdField } from "../Upload/media.attach.js";

const dealItemSchema = z.object({
  menuItemId: z.string().uuid(),
  variantId: z.string().uuid().optional().nullable(),
  locked: z.boolean().default(false),
  quantity: z.number().int().min(1).default(1),
});

export const createDealSchema = z.object({
  title: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional().nullable(),
  imageUrl: legacyImageUrlField,
  imageAssetId: mediaAssetIdField,
  dealPrice: z.coerce.number().positive(),
  isActive: z.boolean().default(true),
  items: z.array(dealItemSchema).min(1, "At least one item is required"),
});

export const updateDealSchema = z.object({
  title: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  imageUrl: legacyImageUrlField,
  imageAssetId: mediaAssetIdField,
  dealPrice: z.coerce.number().positive().optional(),
  isActive: z.boolean().optional(),
  items: z.array(dealItemSchema).min(1).optional(),
});

export const dealParamsSchema = z.object({
  dealId: z.string().uuid(),
});

export type CreateDealDTO = z.infer<typeof createDealSchema>;
export type UpdateDealDTO = z.infer<typeof updateDealSchema>;