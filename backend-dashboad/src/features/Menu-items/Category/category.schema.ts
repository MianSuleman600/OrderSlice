// backend/src/features/Menu-items/Category/category.schema.ts

import { z } from "zod";

// ── Create ─────────────────────────────────────────────────────────────────────
export const createCategorySchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(120)
    .trim(),

  description: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .optional()
    .nullable(),

  // ─── ROOT CAUSE BUG #2 ──────────────────────────────────────────────────
  // Same empty-string problem on the backend.
  // Also: null must be allowed to clear an existing image.
  // .transform() converts "" → null so DB never stores an empty string.
  // ─────────────────────────────────────────────────────────────────────────
  imageUrl: z
    .union([
      z.string().url("Invalid image URL"),
      z.literal(""),
    ])
    .optional()
    .nullable()
    .transform((val) => (val === "" ? null : (val ?? null))),

  isActive: z.boolean().default(true),

  sortOrder: z.number().int().optional().default(0),
});

// ── Update ─────────────────────────────────────────────────────────────────────
export const updateCategorySchema = z.object({
  name: z
    .string()
    .min(2)
    .max(120)
    .trim()
    .optional(),

  description: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .optional()
    .nullable(),

  // Same fix — clearing an image sends "" or null, both must pass
  imageUrl: z
    .union([
      z.string().url("Invalid image URL"),
      z.literal(""),
    ])
    .optional()
    .nullable()
    .transform((val) => (val === "" ? null : (val ?? null))),

  isActive: z.boolean().optional(),
});

// ── Params ─────────────────────────────────────────────────────────────────────
export const categoryIdParamSchema = z.object({
  categoryId: z.string().uuid("Invalid category ID"),
});

// ── List ───────────────────────────────────────────────────────────────────────
export const listCategorySchema = z.object({
  page:     z.number().int().positive().default(1),
  limit:    z.number().int().positive().max(100).default(10),
  search:   z.string().optional(),
  isActive: z.boolean().optional(),
});

export type CreateCategoryDTO  = z.infer<typeof createCategorySchema>;
export type UpdateCategoryDTO  = z.infer<typeof updateCategorySchema>;
export type ListCategoryDTO    = z.infer<typeof listCategorySchema>;
export type CategoryIdParamDTO = z.infer<typeof categoryIdParamSchema>;