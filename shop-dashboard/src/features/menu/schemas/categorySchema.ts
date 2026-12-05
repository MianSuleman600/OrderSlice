// src/features/menu/schemas/categorySchema.ts

import { z } from 'zod';

export const categorySchema = z.object({
  name: z
    .string()
    .min(2, 'Category name must be at least 2 characters')
    .max(100, 'Category name must be less than 100 characters'),

  description: z
    .string()
    .max(500, 'Description must be less than 500 characters')
    .optional(),

  imageUrl: z.string().optional().nullable().transform(value => value || null),
  imageAssetId: z.cuid().nullable().optional(),

  isActive: z.boolean().default(true),
});

// INPUT type  → what react-hook-form works with internally
export type CategoryFormInput = z.input<typeof categorySchema>;

// OUTPUT type → what gets passed to onSubmit / the API
export type CategoryFormData = z.output<typeof categorySchema>;