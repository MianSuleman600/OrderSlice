import { z } from 'zod';

export const inventoryUnitSchema = z.enum([
  'kg',
  'g',
  'lb',
  'oz',
  'l',
  'ml',
  'pcs',
  'dozen',
  'box',
  'bag',
  'bottle',
  'can',
  'sachet',
  'roll',
  'sheet',
]);

export const inventoryCategorySchema = z.enum([
  'dough_flour',
  'dairy',
  'protein',
  'seafood',
  'produce_vegetable',
  'produce_fruit',
  'sauce_condiment',
  'oil_fat',
  'spice_herb',
  'dry_goods',
  'bakery',
  'frozen',
  'beverage_soft',
  'beverage_juice',
  'beverage_water',
  'beverage_hot',
  'packaging',
  'disposable',
  'cleaning',
  'equipment_supply',
  'other',
]);

export const inventoryMovementTypeSchema = z.enum([
  'purchase',
  'consumption',
  'waste',
  'return',
  'adjustment',
  'transfer_in',
  'transfer_out',
]);

// ─── SKU Auto-Generation ──────────────────────────────────────────────────────
// Category abbreviations used for SKU prefix
const CATEGORY_SKU_PREFIX: Record<string, string> = {
  dough_flour: 'FLR',
  dairy: 'DRY',
  protein: 'PRO',
  seafood: 'SEA',
  produce_vegetable: 'VEG',
  produce_fruit: 'FRT',
  sauce_condiment: 'SAU',
  oil_fat: 'OIL',
  spice_herb: 'SPC',
  dry_goods: 'DRG',
  bakery: 'BKR',
  frozen: 'FRZ',
  beverage_soft: 'BSO',
  beverage_juice: 'BJU',
  beverage_water: 'BWA',
  beverage_hot: 'BHO',
  packaging: 'PKG',
  disposable: 'DSP',
  cleaning: 'CLN',
  equipment_supply: 'EQP',
  other: 'OTH',
};

/**
 * Auto-generates a unique SKU from the category.
 * Pattern: `FLR-4K7X` — 3-letter prefix + 4-char alphanumeric suffix
 * This ensures consistency and removes cognitive load from the shop manager.
 */
export function generateSKU(category: string): string {
  const prefix = CATEGORY_SKU_PREFIX[category] ?? 'OTH';
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${suffix}`;
}

const inventoryItemBaseSchema = z.object({
  // ✅ SKU is auto-generated — still validated, but no longer user-editable
  sku: z.string().min(1, 'SKU is required').max(60, 'SKU is too long'),
  name: z.string().min(2, 'Name is required').max(120, 'Name is too long'),
  category: inventoryCategorySchema,
  unit: inventoryUnitSchema,
  currentStock: z.number().min(0, 'Stock cannot be negative'),
  reorderPoint: z.number().min(0, 'Reorder point cannot be negative'),
  parLevel: z.number().min(0, 'Par level cannot be negative'),
  costPerUnit: z.number().min(0, 'Cost cannot be negative'),
  supplierName: z.string().max(200).optional().or(z.literal('')),
  leadTimeDays: z.number().int().min(0).max(365).optional(),
  notes: z.string().max(2000).optional().or(z.literal('')),
  isActive: z.boolean().default(true),
});

export const inventoryItemSchema = inventoryItemBaseSchema.refine(
  (data) => data.parLevel >= data.reorderPoint,
  {
    message: 'Par level must be greater than or equal to reorder point',
    path: ['parLevel'],
  }
);

export const inventoryItemUpdateSchema = inventoryItemBaseSchema.partial();

export const stockAdjustmentSchema = z.object({
  type: inventoryMovementTypeSchema,
  quantity: z.number().positive('Quantity must be greater than 0'),
  unitCost: z.number().min(0).optional(),
  notes: z.string().max(500).optional().or(z.literal('')),
});

export const recipeIngredientSchema = z.object({
  inventoryItemId: z.string().min(1, 'Inventory item is required'),
  quantity: z.number().positive('Quantity must be greater than 0'),
  unit: inventoryUnitSchema,
  wastageFactor: z.number().min(1, 'Wastage factor must be at least 1').max(2, 'Wastage factor too high').default(1),
  isCritical: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
});

export const recipeSchema = z.object({
  menuItemId: z.string().min(1, 'Menu item is required'),
  variantId: z.string().optional().or(z.literal('')),
  yieldQuantity: z.number().positive('Yield quantity must be greater than 0').default(1),
  prepTimeMinutes: z.number().int().min(0).max(600).optional(),
  instructions: z.string().max(3000).optional().or(z.literal('')),
  internalNotes: z.string().max(4000).optional().or(z.literal('')),
  isActive: z.boolean().default(true),
  ingredients: z.array(recipeIngredientSchema).min(1, 'At least one ingredient is required'),
});

export const recipeUpsertSchema = recipeSchema.omit({ menuItemId: true });

export const menuItemRecipeSyncSchema = z.object({
  menuItemId: z.string().min(1, 'Menu item is required'),
  recipes: z.array(recipeUpsertSchema).default([]),
});

export const inventoryModifierSchema = z.object({
  name: z.string().min(2).max(120),
  type: z.enum(['add', 'remove', 'replace']),
  inventoryItemId: z.string().optional(),
  oldInventoryItemId: z.string().optional(),
  newInventoryItemId: z.string().optional(),
  quantityDelta: z.number().positive('Quantity delta must be positive'),
  priceAdjustment: z.number().optional(),
  isActive: z.boolean().default(true),
}).superRefine((data, ctx) => {
  if ((data.type === 'add' || data.type === 'remove') && !data.inventoryItemId) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'inventoryItemId is required for add/remove', path: ['inventoryItemId'] });
  }
  if (data.type === 'replace' && (!data.oldInventoryItemId || !data.newInventoryItemId)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'old/new inventory items are required for replace', path: ['oldInventoryItemId'] });
  }
});

export const orderInventoryDeductionSchema = z.object({
  shopId: z.string().min(1),
  orderId: z.string().min(1),
  idempotencyKey: z.string().min(1),
  performedBy: z.string().optional(),
  lines: z.array(
    z.object({
      menuItemId: z.string().min(1),
      variantId: z.string().optional(),
      quantity: z.number().int().positive(),
      modifiers: z.array(
        z.object({
          modifierId: z.string().min(1),
          quantity: z.number().int().positive().optional(),
        })
      ).optional(),
    })
  ).min(1).optional(),
});

export type InventoryItemFormData = z.infer<typeof inventoryItemSchema>;
export type InventoryItemUpdateFormData = z.infer<typeof inventoryItemUpdateSchema>;
export type StockAdjustmentFormData = z.infer<typeof stockAdjustmentSchema>;
export type RecipeFormData = z.infer<typeof recipeSchema>;
export type RecipeIngredientFormData = z.infer<typeof recipeIngredientSchema>;
export type RecipeUpsertFormData = z.infer<typeof recipeUpsertSchema>;
export type MenuItemRecipeSyncFormData = z.infer<typeof menuItemRecipeSyncSchema>;
export type InventoryModifierFormData = z.infer<typeof inventoryModifierSchema>;
export type OrderInventoryDeductionFormData = z.infer<typeof orderInventoryDeductionSchema>;
