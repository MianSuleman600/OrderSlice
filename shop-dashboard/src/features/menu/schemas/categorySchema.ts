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

  // ─── ROOT CAUSE BUG #1 ────────────────────────────────────────────────────
  // defaultValues sets imageUrl = "" (empty string).
  // z.string().url() REJECTS "" — so when no image is selected, Zod fails
  // validation silently (no toast shown, form just doesn't submit).
  // This means the form only works when a valid URL is present, which is
  // never the case on first load because the field starts as "".
  //
  // Fix: allow "" (no image) OR a valid https:// URL (image uploaded).
  // ─────────────────────────────────────────────────────────────────────────
  imageUrl: z
    .union([
      z.string().url('Must be a valid URL'),
      z.literal(''),  // no image selected → empty string is valid
    ])
    .optional()
    .nullable(),      // allow null when backend returns null for existing records

  isActive: z.boolean().default(true),
});

// INPUT type  → what react-hook-form works with internally
export type CategoryFormInput = z.input<typeof categorySchema>;

// OUTPUT type → what gets passed to onSubmit / the API
export type CategoryFormData = z.output<typeof categorySchema>;