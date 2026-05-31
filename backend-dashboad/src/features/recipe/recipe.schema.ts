import {z}  from "zod"
import { InventoryUnit } from "../inventory/inventory.enums.js" 


export const recipeIngredientSchema = z.object({
  inventoryItemId: z.string().uuid(),
  quantity: z.number().positive(),
  unit: z.nativeEnum(InventoryUnit),

  wastageFactor: z.number().min(1).max(2).default(1),
  isCritical: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
});


export const recipeSchema = z.object({
  menuItemId: z.string().uuid(),
  variantId: z.string().optional().default(""),

  yieldQuantity: z.number().positive().default(1),

  prepTimeMinutes: z.number().int().min(0).optional(),

  instructions: z.string().max(3000).optional(),
  internalNotes: z.string().max(4000).optional(),

  isActive: z.boolean().default(true),

  ingredients: z.array(recipeIngredientSchema).min(1),
});

export const recipeUpdateSchema = recipeSchema
  .omit({ ingredients: true })
  .partial()
  .extend({
    ingredients: z.array(recipeIngredientSchema).optional()
  });

export type RecipeCreateDTO = z.infer<typeof recipeSchema>;
export type RecipeUpdateDTO = z.infer<typeof recipeUpdateSchema>;