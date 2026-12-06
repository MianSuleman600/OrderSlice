// backend/src/features/Menu-items/MenuItem/items.schema.ts

import { z } from "zod";
import { legacyImageUrlField, mediaAssetIdField } from "../../Upload/media.attach.js";

export const ItemBadgeEnum = z.enum(["featured", "bestseller", "new"]);

// ── Variant ────────────────────────────────────────────────────────────────────
export const variantSchema = z.object({
  sizeName:      z.string().min(1).max(50),
  servesPeople:  z.number().int().min(1).max(20).optional().nullable(),
  slices:        z.number().int().min(1).max(32).optional().nullable(),
  sellingPrice:  z.number().positive(),
  originalPrice: z.number().positive().optional().nullable(),
  isAvailable:   z.boolean().default(true),
});

export const variantUpdateSchema = variantSchema.partial();

// ── Create ─────────────────────────────────────────────────────────────────────
export const menuItemCreateSchema = z.object({
  categoryId:      z.string().uuid(),
  name:            z.string().min(1).max(120),
  nameUr:          z.string().trim().max(160).optional().nullable(),
  spiceLevel:      z.number().int().min(0).max(3).optional().nullable(),
  description:     z.string().max(1000).optional().nullable(),
  imageUrl:        legacyImageUrlField,
  imageAssetId:    mediaAssetIdField,
  displayPrepTime: z.number().int().min(0).default(20),
  displayPriority: z.number().int().min(0).default(0),
  itemBadge:       ItemBadgeEnum.optional().nullable(),
  isActive:        z.boolean().default(true),
  trackInventory:  z.boolean().default(false),
  sellingPrice:    z.number().positive().optional(),
  originalPrice:   z.number().positive().optional().nullable(),
  hasVariants:     z.boolean().default(false),
  variants:        z.array(variantSchema).optional(),
}).superRefine((data, ctx) => {
  if (!data.hasVariants) {
    if (data.sellingPrice === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["sellingPrice"],
        message: "sellingPrice is required when hasVariants is false",
      });
    }
  } else {
    if (!data.variants || data.variants.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["variants"],
        message: "At least one variant is required when hasVariants is true",
      });
    }
  }
});

// ── Update ─────────────────────────────────────────────────────────────────────
export const menuItemUpdateSchema = z.object({
  categoryId:      z.string().uuid().optional(),
  name:            z.string().min(1).max(120).optional(),
  nameUr:          z.string().trim().max(160).nullable().optional(),
  spiceLevel:      z.number().int().min(0).max(3).nullable().optional(),
  description:     z.string().max(1000).optional().nullable(),
  imageUrl:        legacyImageUrlField,
  imageAssetId:    mediaAssetIdField,
  displayPrepTime: z.number().int().min(0).optional(),
  displayPriority: z.number().int().min(0).optional(),
  itemBadge:       ItemBadgeEnum.nullable().optional(),
  isActive:        z.boolean().optional(),
  trackInventory:  z.boolean().optional(),
  sellingPrice:    z.number().positive().optional(),
  originalPrice:   z.number().positive().nullable().optional(),
  hasVariants:     z.boolean().optional(),
  // ✅ variants now accepted on update too.
  //    The controller/service should handle upsert logic per variant,
  //    OR the frontend itemService handles variants via separate PATCH calls
  //    (current approach) — either way Zod no longer strips them silently.
  variants:        z.array(variantSchema).optional(),
});

// ── Variant schemas ────────────────────────────────────────────────────────────
export const addVariantSchema    = variantSchema;
export const updateVariantSchema = variantUpdateSchema;

// ── Query ──────────────────────────────────────────────────────────────────────
export const menuItemQuerySchema = z.object({
  cursor:     z.string().optional(),
  limit:      z.coerce.number().int().min(1).max(100).default(20),
  categoryId: z.string().uuid().optional(),
  isActive:   z.coerce.boolean().optional(),
  search:     z.string().max(100).optional(),
});

// ── Types ──────────────────────────────────────────────────────────────────────
export type MenuItemCreateDTO  = z.infer<typeof menuItemCreateSchema>;
export type MenuItemUpdateDTO  = z.infer<typeof menuItemUpdateSchema>;
export type VariantCreateDTO   = z.infer<typeof variantSchema>;
export type VariantUpdateDTO   = z.infer<typeof variantUpdateSchema>;
export type MenuItemQueryDTO   = z.infer<typeof menuItemQuerySchema>;