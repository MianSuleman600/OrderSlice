// ─────────────────────────────────────────────────────────
// recipeEngine.ts
//
// This file computes ingredient demand from recipes.
// It runs on every order placement to determine how much
// of each inventory item to deduct.
//
// CHANGE LOG:
// • SECURITY: Added validateServings() guard — servings = 0 caused
//   division by zero in yieldQuantity scaling. servings < 0 would
//   produce negative demand (adding stock on order — a serious bug).
//   Now throws with a clear message before any computation begins.
//
// • SECURITY: Added wastageFactor clamp to [1.0, 2.0].
//   A wastageFactor of 0 would zero out ingredient demand (free order).
//   A wastageFactor of 100 would deplete all stock on one order.
//   Both are data integrity attacks / bugs. Clamped at source.
//
// • SECURITY: Added quantity > 0 guard in resolveRecipeDemand.
//   Zero or negative ingredient quantity in a recipe is a data error
//   that should never silently produce a wrong stock deduction.
//
// • LOGIC FIX: yieldQuantity = 0 caused division by zero.
//   Now falls back to 1 (one yield per recipe) if 0 is stored.
//
// • LOGIC FIX: evaluateRecipeAvailability — added guard for
//   ing.quantity <= 0 in critical ingredient check. A zero-quantity
//   critical ingredient was marking items unavailable incorrectly.
//
// • ADDED: calculateRecipeCost() — computes the ingredient cost
//   of one serving of a recipe. Used for COGS (cost of goods sold)
//   reporting and margin analysis. Was missing from the engine.
// ─────────────────────────────────────────────────────────

import {
  InventoryItem,
  InventoryModifier,
  MenuAvailabilityEntry,
  Recipe,
  RecipeIngredient,
} from '../types';
import { canConvertUnit, convertUnitQuantity } from './unitConversion';

export interface ResolvedIngredientDemand {
  inventoryItemId: string;
  /** Quantity in the inventory item's native unit (after unit conversion) */
  quantity: number;
}

export interface RecipeCostResult {
  totalCost: number;
  breakdown: Array<{
    inventoryItemId: string;
    itemName: string;
    quantity: number;
    unitCost: number;
    lineCost: number;
  }>;
}

// ─── Internal guards ────────────────────────────────────

/**
 * SECURITY: Validate servings input before any computation.
 * Prevents division-by-zero and negative demand attacks.
 */
const validateServings = (servings: number): void => {
  if (!Number.isFinite(servings) || servings <= 0) {
    throw new Error(
      `Invalid servings value: ${servings}. Servings must be a positive finite number.`,
    );
  }
};

/**
 * SECURITY: Clamp wastageFactor to a safe operational range [1.0, 2.0].
 * 1.0 = no wastage assumed (minimum).
 * 2.0 = 100% wastage (maximum — double the ingredient is consumed).
 * Values outside this range indicate data corruption or a schema bug.
 */
const safeWastageFactor = (raw: number): number => {
  const clamped = Math.min(2.0, Math.max(1.0, raw));
  if (clamped !== raw) {
    console.warn(
      `[recipeEngine] wastageFactor ${raw} out of range [1, 2], clamped to ${clamped}.`,
    );
  }
  return clamped;
};

// ─── Core functions ─────────────────────────────────────

/**
 * Applies a list of selected modifiers to a base ingredient list.
 * Returns a new ingredient list with modifiers applied.
 *
 * Modifier types:
 *   add     — increase quantity of an existing ingredient, or add a new one
 *   remove  — remove an ingredient from the recipe
 *   replace — swap one ingredient for another
 *
 * Does NOT mutate the original baseIngredients array.
 */
export const applyRecipeModifiers = (
  baseIngredients: RecipeIngredient[],
  selected: Array<{ modifierId: string; quantity?: number }>,
  catalog: InventoryModifier[],
): RecipeIngredient[] => {
  // Deep copy — never mutate the source recipe
  const adjusted = baseIngredients.map((ing) => ({ ...ing }));

  for (const pick of selected) {
    const modifier = catalog.find((row) => row.id === pick.modifierId && row.isActive);
    if (!modifier) continue;

    const qty = Math.max(1, pick.quantity ?? 1); // CHANGE: guard quantity >= 1

    if (modifier.type === 'add' && modifier.inventoryItemId) {
      const existing = adjusted.find(
        (row) => row.inventoryItemId === modifier.inventoryItemId,
      );
      if (existing) {
        existing.quantity += modifier.quantityDelta * qty;
      } else {
        adjusted.push({
          id: `mod-${modifier.id}`,
          recipeId: 'modifier',
          inventoryItemId: modifier.inventoryItemId,
          quantity: modifier.quantityDelta * qty,
          unit: 'g',
          wastageFactor: 1,
          isCritical: false,
          sortOrder: 999,
        });
      }
    }

    if (modifier.type === 'remove' && modifier.inventoryItemId) {
      const idx = adjusted.findIndex(
        (row) => row.inventoryItemId === modifier.inventoryItemId,
      );
      if (idx !== -1) adjusted.splice(idx, 1);
    }

    if (
      modifier.type === 'replace' &&
      modifier.oldInventoryItemId &&
      modifier.newInventoryItemId
    ) {
      const idx = adjusted.findIndex(
        (row) => row.inventoryItemId === modifier.oldInventoryItemId,
      );
      if (idx !== -1) adjusted.splice(idx, 1);

      adjusted.push({
        id: `mod-replace-${modifier.id}`,
        recipeId: 'modifier',
        inventoryItemId: modifier.newInventoryItemId,
        quantity: modifier.quantityDelta * qty,
        unit: 'g',
        wastageFactor: 1,
        isCritical: true,
        sortOrder: 999,
      });
    }
  }

  return adjusted;
};

/**
 * Resolves the exact inventory demand for a recipe order.
 * Returns the quantity to deduct from each inventory item (in the item's native unit).
 *
 * This is called by the order fulfillment service to generate
 * automatic InventoryMovement records (type: 'consumption').
 *
 * Formula per ingredient:
 *   demand = (ingredient.quantity × servings / yieldQuantity) × wastageFactor
 *   then converted from ingredient.unit → item.unit
 *
 * @param recipe         The recipe to fulfill
 * @param inventoryById  Map of inventoryItemId → InventoryItem (for unit lookup)
 * @param servings       How many portions are being made (must be > 0)
 * @param selectedModifiers  Customer-selected modifiers for this order
 * @param modifierCatalog    All available modifiers for this shop
 */
export const resolveRecipeDemand = (
  recipe: Recipe,
  inventoryById: Map<string, InventoryItem>,
  servings: number,
  selectedModifiers: Array<{ modifierId: string; quantity?: number }>,
  modifierCatalog: InventoryModifier[],
): ResolvedIngredientDemand[] => {
  // SECURITY: validate inputs before any computation
  validateServings(servings);

  const ingredients = applyRecipeModifiers(
    recipe.ingredients,
    selectedModifiers,
    modifierCatalog,
  );

  // CHANGE: guard yieldQuantity = 0 → fallback to 1
  const yieldQty = recipe.yieldQuantity > 0 ? recipe.yieldQuantity : 1;

  const result: ResolvedIngredientDemand[] = [];

  for (const ing of ingredients) {
    // SECURITY: skip zero or negative quantities — they are data errors,
    // not legitimate "free" ingredients.
    if (ing.quantity <= 0) {
      console.warn(
        `[recipeEngine] Skipping ingredient ${ing.inventoryItemId} with quantity ${ing.quantity}`,
      );
      continue;
    }

    const item = inventoryById.get(ing.inventoryItemId);
    if (!item) {
      // Non-critical missing items are skipped; critical ones are caught
      // downstream by evaluateRecipeAvailability.
      continue;
    }

    if (!canConvertUnit(ing.unit, item.unit)) {
      throw new Error(
        `Unit mismatch in recipe "${recipe.id}" for item "${item.name}": ` +
          `ingredient unit "${ing.unit}" cannot be converted to item unit "${item.unit}".`,
      );
    }

    // SECURITY: clamp wastageFactor to valid range before multiplication
    const wastage = safeWastageFactor(ing.wastageFactor);

    const rawQty = (ing.quantity * servings) / yieldQty * wastage;

    const normalizedQty = convertUnitQuantity(rawQty, ing.unit, item.unit);

    const existing = result.find((row) => row.inventoryItemId === ing.inventoryItemId);
    if (existing) {
      existing.quantity += normalizedQty;
    } else {
      result.push({
        inventoryItemId: ing.inventoryItemId,
        quantity: Number(normalizedQty.toFixed(6)),
      });
    }
  }

  return result;
};

/**
 * Checks whether a recipe can be fulfilled given current inventory levels.
 * Only checks ingredients marked isCritical = true.
 *
 * Used to compute MenuAvailability — items with unavailable recipes
 * should be hidden from the customer ordering UI.
 *
 * CHANGE: added ing.quantity <= 0 guard — zero-quantity critical
 * ingredients were incorrectly marking recipes as unavailable.
 */
export const evaluateRecipeAvailability = (
  recipe: Recipe,
  inventoryById: Map<string, InventoryItem>,
): MenuAvailabilityEntry => {
  const unavailable = (reason: string): MenuAvailabilityEntry => ({
    menuItemId: recipe.menuItemId,
    variantId: recipe.variantId,
    isAvailable: false,
    reason,
  });

  for (const ing of recipe.ingredients) {
    if (!ing.isCritical) continue;

    // CHANGE: skip zero-quantity ingredients — they can't block availability
    if (ing.quantity <= 0) continue;

    const item = inventoryById.get(ing.inventoryItemId);
    if (!item) {
      return unavailable(`Missing inventory item in recipe (id: ${ing.inventoryItemId})`);
    }

    if (!canConvertUnit(ing.unit, item.unit)) {
      return unavailable(`Unit mismatch: ${ing.unit} → ${item.unit} for "${item.name}"`);
    }

    const wastage = safeWastageFactor(ing.wastageFactor);
    const required = convertUnitQuantity(ing.quantity * wastage, ing.unit, item.unit);

    if (item.currentStock < required) {
      return unavailable(`Insufficient stock: "${item.name}" (need ${required.toFixed(3)}, have ${item.currentStock})`);
    }
  }

  return {
    menuItemId: recipe.menuItemId,
    variantId: recipe.variantId,
    isAvailable: true,
  };
};

/**
 * ADDED: Calculates the total ingredient cost of one serving of a recipe.
 *
 * Used for:
 *   - COGS (cost of goods sold) reporting
 *   - Menu item margin analysis
 *   - Profitability dashboard
 *
 * Uses costPerUnit from InventoryItem as the unit cost basis.
 * Does not account for modifier cost adjustments (handled separately).
 */
export const calculateRecipeCost = (
  recipe: Recipe,
  inventoryById: Map<string, InventoryItem>,
): RecipeCostResult => {
  const breakdown: RecipeCostResult['breakdown'] = [];
  let totalCost = 0;

  const yieldQty = recipe.yieldQuantity > 0 ? recipe.yieldQuantity : 1;

  for (const ing of recipe.ingredients) {
    if (ing.quantity <= 0) continue;

    const item = inventoryById.get(ing.inventoryItemId);
    if (!item) continue;
    if (!canConvertUnit(ing.unit, item.unit)) continue;

    const wastage = safeWastageFactor(ing.wastageFactor);
    const qtyPerServing = (ing.quantity / yieldQty) * wastage;
    const normalizedQty = convertUnitQuantity(qtyPerServing, ing.unit, item.unit);
    const lineCost = normalizedQty * item.costPerUnit;

    breakdown.push({
      inventoryItemId: ing.inventoryItemId,
      itemName: item.name,
      quantity: Number(normalizedQty.toFixed(6)),
      unitCost: item.costPerUnit,
      lineCost: Number(lineCost.toFixed(4)),
    });

    totalCost += lineCost;
  }

  return {
    totalCost: Number(totalCost.toFixed(4)),
    breakdown,
  };
};
