// src/utils/recipeEngine.ts
//
// The authoritative demand-resolution engine for inventory management.
// This module is PURE — zero database calls, zero side effects.
// All Prisma Decimal values are converted to plain numbers before entering.
// The caller (inventory.service.ts) owns all database interactions.
//
// ─── Three entry points in the order lifecycle ───────────────────────────────
//
//  1. ORDER CREATED     →  reserveOrderInventoryInTx()  (in inventory.service.ts)
//     evaluateRecipeAvailability() is used as a soft check. If anything is
//     short, we log a warning (non-fatal) so the operator can reject manually.
//     reservedStock is incremented for each ingredient.
//
//  2. STATUS → preparing  →  consumeReservedInventoryInTx()  (inventory.service.ts)
//     When the kitchen starts making the order, convert reservation to actual
//     consumption: decrement both currentStock and reservedStock, and write
//     an InventoryMovement record (type: consumption).
//
//  3. CANCELLATION (before preparing) → releaseReservedInventoryInTx()
//     Releases the reservation without touching currentStock.
//     Food was never made; ingredients return to the available pool.
//
// ─── Why reservedStock matters ───────────────────────────────────────────────
//
//  Without it, two simultaneous orders for the last portion of mozzarella
//  would both pass the availability check and both be confirmed. Only one
//  can actually be made. reservedStock prevents this double-booking.
//
//  available stock = currentStock - reservedStock
//  This is the ONLY number that matters for availability checks.

import { InventoryUnit }                       from "../features/inventory/inventory.enums.js";
import { canConvertUnit, convertUnitQuantity } from "./unitConversion.js";

// ─────────────────────────────────────────────────────────────────────────────
// Input interfaces (Prisma-free — callers convert Decimal → number at boundary)
// ─────────────────────────────────────────────────────────────────────────────

export interface InventorySnapshot {
  id:            string;
  name:          string;
  unit:          InventoryUnit;
  /** Physical stock on hand */
  currentStock:  number;
  /** Stock reserved by open orders not yet being prepared */
  reservedStock: number;
  /** Cost per native unit — used for COGS calculation */
  costPerUnit:   number;
}

export interface RecipeIngredientInput {
  inventoryItemId: string;
  quantity:        number;
  unit:            InventoryUnit;
  wastageFactor:   number;
  isCritical:      boolean;
}

export interface ModifierInput {
  id:                    string;
  type:                  "add" | "remove" | "replace";
  inventoryItemId:       string | null;
  /**
   * Native unit of the `inventoryItemId` item.
   * The service populates this by loading the item alongside the modifier.
   * If null (legacy data or item not found), falls back to InventoryUnit.g.
   */
  inventoryItemUnit:     string | null;
  oldInventoryItemId:    string | null;
  newInventoryItemId:    string | null;
  /**
   * Native unit of the `newInventoryItemId` item (for replace modifiers).
   * Same population rules as inventoryItemUnit.
   */
  newInventoryItemUnit:  string | null;
  quantityDelta:         number;
  isActive:              boolean;
}

export interface RecipeInput {
  id:            string;
  menuItemId:    string;
  variantId:     string | null;
  yieldQuantity: number;
  ingredients:   RecipeIngredientInput[];
  modifiers:     ModifierInput[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Output interfaces
// ─────────────────────────────────────────────────────────────────────────────

export interface ResolvedIngredientDemand {
  inventoryItemId: string;
  /** Quantity in the inventory item's native unit (after any unit conversion) */
  quantity:        number;
}

export interface RecipeAvailabilityResult {
  menuItemId:  string;
  variantId:   string | null;
  isAvailable: boolean;
  reason?:     string;
}

export interface RecipeCostResult {
  /** Total ingredient cost for one serving */
  totalCost: number;
  breakdown: Array<{
    inventoryItemId: string;
    itemName:        string;
    quantity:        number;
    unitCost:        number;
    lineCost:        number;
  }>;
}

// ─────────────────────────────────────────────────────────────────────────────
// Internal guards
// ─────────────────────────────────────────────────────────────────────────────

/**
 * SECURITY: servings must be a positive finite number.
 *   servings = 0  → division by zero in yield scaling
 *   servings < 0  → negative demand = stock is ADDED to inventory on order (exploit)
 *   servings = NaN/Inf → undefined behaviour
 */
const validateServings = (servings: number): void => {
  if (!Number.isFinite(servings) || servings <= 0) {
    throw new Error(
      `[recipeEngine] Invalid servings: "${servings}". Must be a positive finite number.`,
    );
  }
};

/**
 * SECURITY: clamp wastageFactor to [1.0, 2.0].
 *   0   → zeroes demand entirely (free order — exploitable)
 *   100 → depletes all stock in one order (data corruption risk)
 * Values outside [1, 2] indicate a schema bug or tampered data.
 */
const safeWastageFactor = (raw: number): number => {
  const clamped = Math.min(2.0, Math.max(1.0, raw));
  if (clamped !== raw) {
    console.warn(
      `[recipeEngine] wastageFactor ${raw} out of [1, 2]; clamped to ${clamped}.`,
    );
  }
  return clamped;
};

/**
 * Resolves the unit for a modifier-injected ingredient.
 * Prefers the unit stored on the ModifierInput (populated by the service from
 * the actual InventoryItem row). Falls back to InventoryUnit.g only when the
 * service could not provide the unit — this is logged as a warning.
 */
const resolveModifierUnit = (
  modifierId:   string,
  suppliedUnit: string | null,
  fallback:     InventoryUnit,
): InventoryUnit => {
  if (suppliedUnit && Object.values(InventoryUnit).includes(suppliedUnit as InventoryUnit)) {
    return suppliedUnit as InventoryUnit;
  }
  console.warn(
    `[recipeEngine] Modifier ${modifierId} has no unit — defaulting to ${fallback}. ` +
    `Populate ModifierInput.inventoryItemUnit from the DB to fix this.`,
  );
  return fallback;
};

// ─────────────────────────────────────────────────────────────────────────────
// Public functions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Applies customer-selected modifiers (add / remove / replace) to the base
 * ingredient list and returns a NEW list. Does NOT mutate the input.
 *
 * Modifier types:
 *   add     — increase an existing ingredient's quantity, or inject a new one
 *   remove  — eliminate an ingredient entirely (e.g. "no onion")
 *   replace — swap ingredient A for B (e.g. "swap beef patty for chicken")
 *
 * Units on modifier-injected ingredients are sourced from ModifierInput.inventoryItemUnit
 * (populated by the service from the DB).  This fixes the previous hard-coding
 * to InventoryUnit.g which caused wrong deductions for non-gram units.
 */
export const applyRecipeModifiers = (
  baseIngredients: RecipeIngredientInput[],
  selected:        Array<{ modifierId: string; quantity?: number }>,
  catalog:         ModifierInput[],
): RecipeIngredientInput[] => {
  // Shallow-clone every ingredient so we never mutate the original recipe
  const adjusted: RecipeIngredientInput[] = baseIngredients.map((ing) => ({ ...ing }));

  for (const pick of selected) {
    const modifier = catalog.find((m) => m.id === pick.modifierId && m.isActive);
    if (!modifier) continue;

    // qty = how many times this modifier is applied (minimum 1)
    const qty = Math.max(1, pick.quantity ?? 1);

    if (modifier.type === "add" && modifier.inventoryItemId) {
      const unit     = resolveModifierUnit(modifier.id, modifier.inventoryItemUnit, InventoryUnit.g);
      const existing = adjusted.find((row) => row.inventoryItemId === modifier.inventoryItemId);

      if (existing) {
        existing.quantity += modifier.quantityDelta * qty;
      } else {
        adjusted.push({
          inventoryItemId: modifier.inventoryItemId,
          quantity:        modifier.quantityDelta * qty,
          unit,
          wastageFactor:   1,
          isCritical:      false,
        });
      }
    }

    if (modifier.type === "remove" && modifier.inventoryItemId) {
      const idx = adjusted.findIndex(
        (row) => row.inventoryItemId === modifier.inventoryItemId,
      );
      if (idx !== -1) adjusted.splice(idx, 1);
    }

    if (
      modifier.type === "replace" &&
      modifier.oldInventoryItemId &&
      modifier.newInventoryItemId
    ) {
      const idx = adjusted.findIndex(
        (row) => row.inventoryItemId === modifier.oldInventoryItemId,
      );
      if (idx !== -1) adjusted.splice(idx, 1);

      const unit = resolveModifierUnit(modifier.id, modifier.newInventoryItemUnit, InventoryUnit.g);
      adjusted.push({
        inventoryItemId: modifier.newInventoryItemId,
        quantity:        modifier.quantityDelta * qty,
        unit,
        wastageFactor:   1,
        isCritical:      true,
      });
    }
  }

  return adjusted;
};

/**
 * Resolves the exact inventory deduction demand for one recipe × servings.
 *
 * Formula per ingredient:
 *   demand = (ingredient.quantity × servings / yieldQuantity) × wastageFactor
 *   then converted: ingredient.unit → item's native unit
 *
 * If the same inventory item appears in multiple ingredient rows, their
 * demands are SUMMED into a single ResolvedIngredientDemand entry.
 *
 * Throws if a unit conversion is impossible (e.g. kg → ml) — this represents
 * a recipe configuration error that must be fixed by the operator.
 */
export const resolveRecipeDemand = (
  recipe:          RecipeInput,
  inventoryById:   Map<string, InventorySnapshot>,
  servings:        number,
  selectedMods:    Array<{ modifierId: string; quantity?: number }> = [],
  modifierCatalog: ModifierInput[] = [],
): ResolvedIngredientDemand[] => {
  validateServings(servings);

  const ingredients = applyRecipeModifiers(
    recipe.ingredients,
    selectedMods,
    modifierCatalog,
  );

  // Guard: yieldQuantity ≤ 0 is a data error; treat as 1
  const yieldQty = recipe.yieldQuantity > 0 ? recipe.yieldQuantity : 1;
  const result: ResolvedIngredientDemand[] = [];

  for (const ing of ingredients) {
    if (ing.quantity <= 0) {
      console.warn(
        `[recipeEngine] Skipping ingredient ${ing.inventoryItemId} in recipe "${recipe.id}" ` +
        `— quantity ${ing.quantity} is not positive.`,
      );
      continue;
    }

    const item = inventoryById.get(ing.inventoryItemId);
    if (!item) continue; // non-critical missing item; critical ones blocked upstream

    if (!canConvertUnit(ing.unit, item.unit)) {
      throw new Error(
        `[recipeEngine] Unit mismatch in recipe "${recipe.id}" for item "${item.name}": ` +
        `cannot convert "${ing.unit}" → "${item.unit}". Fix the recipe or the inventory item's unit.`,
      );
    }

    const wastage  = safeWastageFactor(ing.wastageFactor);
    const rawQty   = (ing.quantity * servings / yieldQty) * wastage;
    const finalQty = convertUnitQuantity(rawQty, ing.unit, item.unit);

    const existing = result.find((r) => r.inventoryItemId === ing.inventoryItemId);
    if (existing) {
      existing.quantity += finalQty;
    } else {
      result.push({ inventoryItemId: ing.inventoryItemId, quantity: finalQty });
    }
  }

  // Round to 6 decimal places — sufficient for all food-service quantities
  return result.map((r) => ({ ...r, quantity: Number(r.quantity.toFixed(6)) }));
};

/**
 * Checks whether a recipe CAN be fulfilled for the given number of servings
 * with current available inventory.
 *
 *   available = currentStock − reservedStock
 *   required  = (quantity × servings / yieldQuantity) × wastageFactor
 *               converted to the item's native unit
 *
 * Only isCritical ingredients block availability.
 * `servings` defaults to 1 for menu availability scans (checking "can at
 * least one serving be made"). Pass the actual order item quantity for
 * pre-flight checks inside createOrder.
 */
export const evaluateRecipeAvailability = (
  recipe:        RecipeInput,
  inventoryById: Map<string, InventorySnapshot>,
  servings:      number = 1,
): RecipeAvailabilityResult => {
  validateServings(servings);

  const yieldQty = recipe.yieldQuantity > 0 ? recipe.yieldQuantity : 1;

  const unavailable = (reason: string): RecipeAvailabilityResult => ({
    menuItemId:  recipe.menuItemId,
    variantId:   recipe.variantId,
    isAvailable: false,
    reason,
  });

  for (const ing of recipe.ingredients) {
    if (!ing.isCritical)   continue;
    if (ing.quantity <= 0) continue;

    const item = inventoryById.get(ing.inventoryItemId);
    if (!item) {
      return unavailable(
        `Inventory item not found (id: ${ing.inventoryItemId}). ` +
        `Re-save the recipe to fix this broken reference.`,
      );
    }

    if (!canConvertUnit(ing.unit, item.unit)) {
      return unavailable(
        `Unit mismatch: cannot convert "${ing.unit}" → "${item.unit}" ` +
        `for item "${item.name}". Fix the recipe or the inventory item's unit.`,
      );
    }

    const wastage   = safeWastageFactor(ing.wastageFactor);
    const required  = convertUnitQuantity(
      (ing.quantity * servings / yieldQty) * wastage,
      ing.unit,
      item.unit,
    );
    // CRITICAL: use available (currentStock - reservedStock), NOT currentStock alone
    const available = item.currentStock - item.reservedStock;

    if (available < required) {
      return unavailable(
        `Insufficient "${item.name}": ` +
        `need ${required.toFixed(4)} ${item.unit} for ${servings} serving(s), ` +
        `available ${available.toFixed(4)} ${item.unit} ` +
        `(${item.currentStock.toFixed(4)} on hand, ` +
        `${item.reservedStock.toFixed(4)} reserved by other orders).`,
      );
    }
  }

  return { menuItemId: recipe.menuItemId, variantId: recipe.variantId, isAvailable: true };
};

/**
 * Calculates the total ingredient cost of ONE serving of a recipe.
 *
 * Formula per ingredient:
 *   lineCost = (ingredient.quantity / yieldQuantity) × wastageFactor × costPerUnit
 *
 * Used for COGS, gross margin, and profitability dashboard reporting.
 */
export const calculateRecipeCost = (
  recipe:        RecipeInput,
  inventoryById: Map<string, InventorySnapshot>,
): RecipeCostResult => {
  const breakdown: RecipeCostResult["breakdown"] = [];
  let totalCost = 0;

  const yieldQty = recipe.yieldQuantity > 0 ? recipe.yieldQuantity : 1;

  for (const ing of recipe.ingredients) {
    if (ing.quantity <= 0) continue;

    const item = inventoryById.get(ing.inventoryItemId);
    if (!item)                                continue;
    if (!canConvertUnit(ing.unit, item.unit)) continue;

    const wastage       = safeWastageFactor(ing.wastageFactor);
    const qtyPerServing = (ing.quantity / yieldQty) * wastage;
    const normalizedQty = convertUnitQuantity(qtyPerServing, ing.unit, item.unit);
    const lineCost      = normalizedQty * item.costPerUnit;

    breakdown.push({
      inventoryItemId: ing.inventoryItemId,
      itemName:        item.name,
      quantity:        Number(normalizedQty.toFixed(6)),
      unitCost:        item.costPerUnit,
      lineCost:        Number(lineCost.toFixed(4)),
    });

    totalCost += lineCost;
  }

  return {
    totalCost: Number(totalCost.toFixed(4)),
    breakdown,
  };
};