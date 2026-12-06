import { z } from "zod";

const optionSchema = z.object({
  name:            z.string().trim().min(1).max(100),
  priceAdjustment: z.number().default(0),
  isDefault:       z.boolean().default(false),
  isAvailable:     z.boolean().default(true),
  sortOrder:       z.number().int().default(0),
  ingredientId:    z.string().uuid().nullable().optional(),
});

export const createModifierGroupSchema = z.object({
  name:        z.string().trim().min(1).max(100),
  description: z.string().trim().max(300).optional(),
  isRequired:  z.boolean().default(false),
  minSelect:   z.number().int().min(0).default(0),
  maxSelect:   z.number().int().min(1).default(1),
  sortOrder:   z.number().int().default(0),
  isActive:    z.boolean().default(true),
  options:     z.array(optionSchema).min(1, "At least one option is required"),
}).refine((d) => d.minSelect <= d.maxSelect, {
  message: "minSelect cannot exceed maxSelect",
  path:    ["minSelect"],
});

export const updateModifierGroupSchema = z.object({
  name:        z.string().trim().min(1).max(100).optional(),
  description: z.string().trim().max(300).optional(),
  isRequired:  z.boolean().optional(),
  minSelect:   z.number().int().min(0).optional(),
  maxSelect:   z.number().int().min(1).optional(),
  sortOrder:   z.number().int().optional(),
  isActive:    z.boolean().optional(),
});

export const createModifierOptionSchema = optionSchema;

export const updateModifierOptionSchema = z.object({
  name:            z.string().trim().min(1).max(100).optional(),
  priceAdjustment: z.number().optional(),
  isDefault:       z.boolean().optional(),
  isAvailable:     z.boolean().optional(),
  sortOrder:       z.number().int().optional(),
  ingredientId:    z.string().uuid().nullable().optional(),
});

export type CreateModifierGroupDTO  = z.infer<typeof createModifierGroupSchema>;
export type UpdateModifierGroupDTO  = z.infer<typeof updateModifierGroupSchema>;
export type CreateModifierOptionDTO = z.infer<typeof createModifierOptionSchema>;
export type UpdateModifierOptionDTO = z.infer<typeof updateModifierOptionSchema>;
