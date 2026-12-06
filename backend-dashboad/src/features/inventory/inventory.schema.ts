// src/features/inventory/inventory.schema.ts
//
// ⚠ SCHEMA MIGRATION REQUIRED — these fields are validated here but require
// corresponding columns in the InventoryItem table. Run the migration in
// inventory.enums.ts first, then add to schema.prisma:
//
//   model InventoryItem {
//     ...existing fields...
//     supplierName    String?
//     leadTimeDays    Int?
//     notes           String?
//     lastRestockedAt DateTime?
//   }

import { z } from "zod";
import {
  InventoryCategory,
  InventoryMovementType,
  InventoryUnit,
  StockStatus,
} from "./inventory.enums.js";

// ─── Recipe ingredient (reused across upsert + sync) ─────────────────────────

const recipeIngredientSchema = z.object({
  inventoryItemId: z.string().uuid(),
  quantity:        z.number().positive(),
  unit:            z.nativeEnum(InventoryUnit),
  wastageFactor:   z.number().min(1).max(2).default(1),
  isCritical:      z.boolean().default(true),
  sortOrder:       z.number().int().min(0).default(0),
});

// ─── Recipe entry used inside syncRecipes ─────────────────────────────────────

const recipeUpsertEntrySchema = z.object({
  variantId:       z.string().uuid().optional().or(z.literal("")),
  yieldQuantity:   z.number().positive().default(1),
  prepTimeMinutes: z.number().int().min(0).optional(),
  instructions:    z.string().max(3_000).optional().or(z.literal("")),
  internalNotes:   z.string().max(4_000).optional().or(z.literal("")),
  isActive:        z.boolean().default(true),
  ingredients:     z.array(recipeIngredientSchema).min(1),
});

// ─── Duplicate-variant guard (reused by syncRecipesSchema) ───────────────────

const ensureUniqueRecipeVariants = (
  recipes: Array<{ variantId?: string | undefined }>,
  ctx: z.RefinementCtx,
) => {
  const seen = new Set<string>();
  recipes.forEach((recipe, index) => {
    const key = recipe.variantId?.trim() || "__base__";
    if (seen.has(key)) {
      ctx.addIssue({
        code:    z.ZodIssueCode.custom,
        path:    ["recipes", index, "variantId"],
        message: "Duplicate recipe entry for this menu item variant",
      });
    }
    seen.add(key);
  });
};

// ─── Inventory Item ───────────────────────────────────────────────────────────

/**
 * shopId is NOT in this schema — always injected by the controller from
 * req.shopId (set by requireShop middleware). Never trust shopId from the body.
 */
export const createItemBodySchema = z.object({
  name:         z.string().min(2).max(120).trim(),
  sku:          z.string().min(1).max(60).trim().toUpperCase(),
  category:     z.nativeEnum(InventoryCategory),
  unit:         z.nativeEnum(InventoryUnit),
  currentStock: z.number().min(0).default(0),
  costPerUnit:  z.number().min(0).default(0),
  reorderPoint: z.number().min(0).default(0),
  parLevel:     z.number().min(0).default(0),
  isActive:     z.boolean().default(true),
  ingredientId: z.string().uuid().nullable().optional(),
  // ⚠ Fields below require schema migration (see file header)
  supplierName: z.string().max(200).trim().optional().or(z.literal("")).optional(),
  leadTimeDays: z.number().int().min(0).max(365).optional(),
  notes:        z.string().max(2_000).trim().optional().or(z.literal("")).optional(),
});

/** Internal schema — controller merges shopId before parsing */
export const createItemSchema = createItemBodySchema.extend({
  shopId: z.string().uuid(),
});

export const updateItemSchema = z
  .object({
    name:         z.string().min(2).max(120).trim().optional(),
    sku:          z.string().min(1).max(60).trim().toUpperCase().optional(),
    category:     z.nativeEnum(InventoryCategory).optional(),
    unit:         z.nativeEnum(InventoryUnit).optional(),
    costPerUnit:  z.number().min(0).optional(),
    reorderPoint: z.number().min(0).optional(),
    parLevel:     z.number().min(0).optional(),
    isActive:     z.boolean().optional(),
    ingredientId: z.string().uuid().nullable().optional(),
    // ⚠ Fields below require schema migration (see file header)
    supplierName: z.string().max(200).trim().optional().or(z.literal("")).optional(),
    leadTimeDays: z.number().int().min(0).max(365).optional(),
    notes:        z.string().max(2_000).trim().optional().or(z.literal("")).optional(),
  })
  .strict(); // rejects unknown keys — prevents accidental stock mutation via PATCH body

export const getItemsQuerySchema = z.object({
  search:          z.string().max(100).trim().optional(),
  category:        z.nativeEnum(InventoryCategory).optional(),
  stockStatus:     z.nativeEnum(StockStatus).optional(),
  includeInactive: z.coerce.boolean().optional().default(false),
  cursor:          z.string().uuid().optional(),
  limit:           z.coerce.number().int().min(1).max(100).default(50),
  sortBy:          z
    .enum(["id", "createdAt", "name", "updatedAt", "currentStock"])
    .default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

// ─── Inventory Movement ───────────────────────────────────────────────────────

export const createMovementBodySchema = z.object({
  type:          z.nativeEnum(InventoryMovementType),
  quantity:      z.number().positive(),
  unitCost:      z.number().min(0).nullable().optional(),
  referenceType: z.string().max(50).nullable().optional(),
  referenceId:   z.string().max(120).nullable().optional(),
  notes:         z.string().max(500).nullable().optional(),
});

/** Internal — controller merges shopId, itemId, createdById */
export const createMovementSchema = createMovementBodySchema.extend({
  shopId:      z.string().uuid(),
  itemId:      z.string().uuid(),
  createdById: z.string().uuid(),
});

export const getMovementsQuerySchema = z.object({
  itemId:    z.string().uuid().optional(),
  type:      z.nativeEnum(InventoryMovementType).optional(),
  cursor:    z.string().uuid().optional(),
  limit:     z.coerce.number().int().min(1).max(100).default(50),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

// ─── Recipes ─────────────────────────────────────────────────────────────────

export const upsertRecipeSchema = z.object({
  menuItemId:      z.string().uuid(),
  variantId:       z.string().uuid().optional().or(z.literal("")),
  yieldQuantity:   z.number().positive().default(1),
  prepTimeMinutes: z.number().int().min(0).optional(),
  instructions:    z.string().max(3_000).optional().or(z.literal("")),
  internalNotes:   z.string().max(4_000).optional().or(z.literal("")),
  isActive:        z.boolean().default(true),
  ingredients:     z
    .array(recipeIngredientSchema)
    .min(1)
    .superRefine((ings, ctx) => {
      // Prevent duplicate inventory items in a single recipe
      const seen = new Set<string>();
      ings.forEach((ing, i) => {
        if (seen.has(ing.inventoryItemId)) {
          ctx.addIssue({
            code:    z.ZodIssueCode.custom,
            path:    [i, "inventoryItemId"],
            message: "Duplicate inventory item in recipe ingredients",
          });
        }
        seen.add(ing.inventoryItemId);
      });
    }),
});

export const syncRecipesSchema = z
  .object({
    menuItemId: z.string().uuid(),
    recipes:    z.array(recipeUpsertEntrySchema).default([]),
  })
  .superRefine((data, ctx) => ensureUniqueRecipeVariants(data.recipes, ctx));

export const getRecipesQuerySchema = z.object({
  menuItemId: z.string().uuid().optional(),
});

// ─── Modifiers ────────────────────────────────────────────────────────────────

export const createModifierSchema = z
  .object({
    recipeId:           z.string().uuid().optional(),
    name:               z.string().min(2).max(120),
    type:               z.enum(["add", "remove", "replace"]),
    inventoryItemId:    z.string().uuid().optional(),
    oldInventoryItemId: z.string().uuid().optional(),
    newInventoryItemId: z.string().uuid().optional(),
    quantityDelta:      z.number().positive(),
    priceAdjustment:    z.number().default(0),
    isActive:           z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if ((data.type === "add" || data.type === "remove") && !data.inventoryItemId) {
      ctx.addIssue({
        code:    z.ZodIssueCode.custom,
        path:    ["inventoryItemId"],
        message: "inventoryItemId is required for add/remove modifiers",
      });
    }
    if (data.type === "replace" && (!data.oldInventoryItemId || !data.newInventoryItemId)) {
      ctx.addIssue({
        code:    z.ZodIssueCode.custom,
        path:    ["oldInventoryItemId"],
        message: "oldInventoryItemId and newInventoryItemId are required for replace modifiers",
      });
    }
  });

export const getModifiersQuerySchema = z.object({
  recipeId: z.string().uuid().optional(),
});

// ─── Menu Availability ────────────────────────────────────────────────────────

export const getMenuAvailabilityQuerySchema = z.object({
  menuItemId: z.string().uuid().optional(),
});

// ─── Order Inventory Deduction ────────────────────────────────────────────────

export const orderInventoryDeductionSchema = z.object({
  orderId: z.string().uuid(),
  /**
   * idempotencyKey prevents re-deduction if the same request is retried.
   * The service uses the orderId itself for internally-triggered deductions.
   */
  idempotencyKey: z.string().min(1).max(200),
  performedBy:    z.string().max(200).optional(),
  lines: z
    .array(
      z.object({
        menuItemId: z.string().uuid(),
        variantId:  z.string().uuid().optional(),
        quantity:   z.number().int().positive(),
        modifiers:  z
          .array(
            z.object({
              modifierId: z.string().uuid(),
              quantity:   z.number().int().positive().optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
});

// ─── Exported types ───────────────────────────────────────────────────────────

export type CreateItemDTO               = z.infer<typeof createItemSchema>;
export type CreateItemBodyDTO           = z.infer<typeof createItemBodySchema>;
export type UpdateItemDTO               = z.infer<typeof updateItemSchema>;
export type GetItemsQueryDTO            = z.infer<typeof getItemsQuerySchema>;
export type CreateMovementDTO           = z.infer<typeof createMovementSchema>;
export type CreateMovementBodyDTO       = z.infer<typeof createMovementBodySchema>;
export type GetMovementsQueryDTO        = z.infer<typeof getMovementsQuerySchema>;
export type UpsertRecipeDTO             = z.infer<typeof upsertRecipeSchema>;
export type SyncRecipesDTO              = z.infer<typeof syncRecipesSchema>;
export type GetRecipesQueryDTO          = z.infer<typeof getRecipesQuerySchema>;
export type CreateModifierDTO           = z.infer<typeof createModifierSchema>;
export type GetModifiersQueryDTO        = z.infer<typeof getModifiersQuerySchema>;
export type GetMenuAvailabilityQueryDTO = z.infer<typeof getMenuAvailabilityQuerySchema>;
export type OrderInventoryDeductionDTO  = z.infer<typeof orderInventoryDeductionSchema>;