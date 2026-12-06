// src/features/menu/schemas/itemSchemas.ts

import { z } from 'zod';
import { inventoryUnitSchema } from '@/src/features/inventory/schemas/inventorySchemas';

export const inventoryTrackingModeSchema = z.enum(['manual', 'linked_item', 'recipe']);

export const recipeIngredientSchema = z.object({
  inventoryItemId: z.string().min(1, 'Ingredient is required'),
  quantity: z.number().positive('Quantity must be greater than 0'),
  unit: inventoryUnitSchema,
  wastageFactor: z.number().min(1).max(2).default(1),
  isCritical: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
});

export const recipeDraftSchema = z.object({
  yieldQuantity: z.number().positive().default(1),
  prepTimeMinutes: z.number().int().min(0).max(600).optional(),
  isActive: z.boolean().default(true),
  instructions: z.string().max(3000).optional().or(z.literal('')),
  internalNotes: z.string().max(4000).optional().or(z.literal('')),
  ingredients: z.array(recipeIngredientSchema).default([]),
});

export const variantSchema = z
  .object({
    sizeName: z.string().min(1, 'Size name is required').max(30),
    servesPeople: z.number().int().min(1).max(20).optional(),
    slices: z.number().int().min(1).max(32).optional(),
    originalPrice: z.number().min(0).optional(),
    sellingPrice: z.number().min(1, 'Selling price must be at least 1').max(999999),
    isAvailable: z.boolean().default(true),
  })
  .refine(
    (data) => {
      if (data.originalPrice !== undefined) {
        return data.sellingPrice <= data.originalPrice;
      }
      return true;
    },
    { message: 'Selling price cannot be greater than original price', path: ['sellingPrice'] }
  );

// ─────────────────────────────────────────────────────────────────────────────
// menuItemSchema — exported for use in ItemFormDialog zodResolver
// MenuItemFormData — exported type for all form-related code
// ─────────────────────────────────────────────────────────────────────────────
export const menuItemSchema = z
  .object({
    categoryId: z.string().min(1, 'Category is required'),
    name: z.string().min(2, 'Name must be at least 2 characters').max(200),
    nameUr: z.string().max(160).optional().or(z.literal('')),
    spiceLevel: z.number().int().min(0).max(3).optional(),
    description: z.string().max(1000).optional().or(z.literal('')),
    hasVariants: z.boolean().default(false),
    basePrice: z.number().min(0).optional(),
    originalBasePrice: z.number().min(0).optional(),
    preparationTime: z.number().int().min(1).max(300).default(20),
    isActive: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
    isBestseller: z.boolean().default(false),
    isNew: z.boolean().default(false),
    displayPriority: z.number().int().min(0).max(100).default(0),
    trackInventory: z.boolean().default(false),
    inventoryTrackingMode: inventoryTrackingModeSchema.default('manual'),
    inventoryItemId: z.string().optional().or(z.literal('')),
    stockQuantity: z.number().int().min(0).optional(),

    // ✅ Image is now REQUIRED — must be a valid URL
    imageUrl: z.string().min(1, 'Item image is required'),
    imageAssetId: z.cuid().nullable().optional(),

    // Optional human-readable alt/caption text for the item image (accessibility).
    // NOTE: the backend `menu-items` payload has no alt column yet, so this is
    // currently used only for the in-dashboard preview's alt attribute and falls
    // back to the item name when empty. Wire it into toBackendPayload once the
    // API/schema gains an image-alt field.
    imageAlt: z.string().max(200).optional().or(z.literal('')),

    variants: z.array(variantSchema).optional(),
    recipe: recipeDraftSchema.optional(),
    variantRecipes: z.array(recipeDraftSchema).optional(),
  })
  .refine(
    (data) => {
      if (data.hasVariants) return !(!data.variants || data.variants.length === 0);
      return !(data.basePrice === undefined || data.basePrice <= 0);
    },
    {
      message: 'Either add size variants or set a base price greater than 0',
      path: ['basePrice'],
    }
  )
  .refine(
    (data) => {
      if (!data.trackInventory) return data.inventoryTrackingMode === 'manual';
      if (data.inventoryTrackingMode === 'linked_item') return !!data.inventoryItemId;
      if (data.inventoryTrackingMode === 'manual') return data.stockQuantity !== undefined;
      if (data.inventoryTrackingMode === 'recipe') {
        // Recipe ingredients are configured later in the Inventory > Recipes tab
        return true;
      }
      return false;
    },
    {
      message: 'Configure stock source for the selected tracking mode',
      path: ['inventoryTrackingMode'],
    }
  );

export type VariantFormData               = z.infer<typeof variantSchema>;
export type RecipeIngredientDraft         = z.infer<typeof recipeIngredientSchema>;
export type RecipeDraft                   = z.infer<typeof recipeDraftSchema>;
export type InventoryTrackingModeFormData = z.infer<typeof inventoryTrackingModeSchema>;
export type MenuItemFormData              = z.infer<typeof menuItemSchema>;