// src/features/inventory/inventory.service.ts
//
// âš  SCHEMA MIGRATIONS REQUIRED before this file compiles cleanly:
//
//   1. Add to InventoryMovementType enum (schema.prisma):
//        reservation
//        reservation_release
//
//   2. Add to InventoryItem model (schema.prisma):
//        supplierName    String?
//        leadTimeDays    Int?
//        notes           String?
//        lastRestockedAt DateTime?
//
//   Then run: npx prisma migrate dev
//
// Until migrations are applied, TypeScript will surface compile errors on
// the fields/enum values marked with âš  below.

import { Prisma }   from "../../../generated/prisma/client.js";
import { InventoryMovementType as PrismaInventoryMovementTypeEnum } from "../../../generated/prisma/enums.js";
import type { InventoryMovementType as PrismaInventoryMovementType } from "../../../generated/prisma/enums.js";
import { prisma }   from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { emitNewNotification } from "../../core/realtime/notificationEmitter.js";
import {
  evaluateRecipeAvailability,
  resolveRecipeDemand,
  type InventorySnapshot,
  type ModifierInput,
  type RecipeInput,
} from "../../utils/recipeEngine.js";
import { InventoryMovementType, StockStatus } from "./inventory.enums.js";
import type {
  CreateItemDTO,
  CreateModifierDTO,
  CreateMovementDTO,
  GetItemsQueryDTO,
  GetMenuAvailabilityQueryDTO,
  GetModifiersQueryDTO,
  GetMovementsQueryDTO,
  GetRecipesQueryDTO,
  OrderInventoryDeductionDTO,
  SyncRecipesDTO,
  UpdateItemDTO,
  UpsertRecipeDTO,
} from "./inventory.schema.js";

// â”€â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

type PrismaTx = Prisma.TransactionClient;

type RecipeWithRelations = Prisma.RecipeGetPayload<{
  include: {
    ingredients: true;
    modifiers:   true;
    variant:     { select: { id: true; sizeName: true } };
  };
}>;

type InventoryMovementWithActor = Prisma.InventoryMovementGetPayload<{
  include: { createdBy: { select: { id: true; email: true } } };
}>;

// â”€â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const ADDITIVE_TYPES = new Set([
  InventoryMovementType.purchase,
  InventoryMovementType.return,
  InventoryMovementType.transfer_in,
]);

const SUBTRACTIVE_TYPES = new Set([
  InventoryMovementType.consumption,
  InventoryMovementType.waste,
  InventoryMovementType.transfer_out,
]);

// Prisma v7's new 'prisma-client' generator does not yet reflect ADD VALUE
// enum migrations in the generated TypeScript types, so the generated
// PrismaInventoryMovementTypeEnum lacks 'reservation' and 'reservation_release'.
// Migration 20260612000002 has been applied — the DB accepts these values at runtime.
// The cast is a pure TS workaround; remove it once Prisma v7 fixes enum regeneration.
const RESERVATION_MOVEMENT         = InventoryMovementType.reservation         as unknown as PrismaInventoryMovementType;
const RESERVATION_RELEASE_MOVEMENT = InventoryMovementType.reservation_release as unknown as PrismaInventoryMovementType;

const INVENTORY_NOTIFICATION_REFERENCE_TYPE = "inventory";

function resolveInventoryAlertStatus(
  currentStock: Prisma.Decimal | number,
  reorderPoint: Prisma.Decimal | number,
): "ok" | "low_stock" | "out_of_stock" {
  const current = typeof currentStock === "number" ? currentStock : toNum(currentStock);
  const reorder = typeof reorderPoint === "number" ? reorderPoint : toNum(reorderPoint);

  if (current <= 0) return "out_of_stock";
  if (reorder > 0 && current <= reorder) return "low_stock";
  return "ok";
}

export async function syncInventoryAlertNotifications(
  shopId: string,
  itemIds?: string[],
): Promise<void> {
  const normalizedItemIds = itemIds?.filter(Boolean);

  const items = await prisma.inventoryItem.findMany({
    where: {
      shopId,
      ...(normalizedItemIds && normalizedItemIds.length > 0
        ? { id: { in: normalizedItemIds } }
        : {}),
    },
    select: {
      id: true,
      name: true,
      sku: true,
      unit: true,
      isActive: true,
      currentStock: true,
      reorderPoint: true,
    },
  });

  const existing = await prisma.notification.findMany({
    where: {
      shopId,
      referenceType: INVENTORY_NOTIFICATION_REFERENCE_TYPE,
      ...(normalizedItemIds && normalizedItemIds.length > 0
        ? { referenceId: { in: normalizedItemIds } }
        : {}),
    },
    select: {
      id: true,
      referenceId: true,
      readAt: true,
      title: true,
      message: true,
      type: true,
    },
  });

  const notificationsByItemId = new Map<string, typeof existing>();
  for (const row of existing) {
    if (!row.referenceId) continue;
    const bucket = notificationsByItemId.get(row.referenceId) ?? [];
    bucket.push(row);
    notificationsByItemId.set(row.referenceId, bucket);
  }

  const activeIds = new Set(items.filter((item) => item.isActive).map((item) => item.id));

  for (const item of items) {
    const rows = notificationsByItemId.get(item.id) ?? [];
    const unread = rows.find((row) => !row.readAt);

    if (!item.isActive) {
      if (unread) {
        await prisma.notification.update({
          where: { id: unread.id },
          data: { readAt: new Date() },
        });
      }
      continue;
    }

    const status = resolveInventoryAlertStatus(item.currentStock, item.reorderPoint);
    if (status === "ok") {
      if (unread) {
        await prisma.notification.update({
          where: { id: unread.id },
          data: { readAt: new Date() },
        });
      }
      continue;
    }

    const currentStock = toNum(item.currentStock);
    const reorderPoint = toNum(item.reorderPoint);
    const title = status === "out_of_stock" ? "Item out of stock" : "Low stock alert";
    const message = status === "out_of_stock"
      ? `${item.name} (${item.sku}) is out of stock.`
      : `${item.name} (${item.sku}) is running low: ${currentStock.toFixed(2)} ${item.unit} left, reorder point ${reorderPoint.toFixed(2)} ${item.unit}.`;
    const type = status === "out_of_stock" ? "error" : "warning";

    if (unread) {
      if (unread.title !== title || unread.message !== message || unread.type !== type) {
        await prisma.notification.update({
          where: { id: unread.id },
          data: { title, message, type },
        });
      }
      continue;
    }

    const created = await prisma.notification.create({
      data: {
        shopId,
        title,
        message,
        type,
        referenceId: item.id,
        referenceType: INVENTORY_NOTIFICATION_REFERENCE_TYPE,
        deepLink: "/dashboard/inventory",
      },
    });

    try {
      emitNewNotification(shopId, null, {
        id: created.id,
        title,
        message,
        type,
        referenceId: item.id,
        referenceType: INVENTORY_NOTIFICATION_REFERENCE_TYPE,
        deepLink: "/dashboard/inventory",
        readAt: null,
        createdAt: created.createdAt.toISOString(),
      });
    } catch { /* non-fatal */ }
  }

  if (normalizedItemIds && normalizedItemIds.length > 0) {
    const staleItemIds = normalizedItemIds.filter((itemId) => !activeIds.has(itemId));
    if (staleItemIds.length > 0) {
      await prisma.notification.updateMany({
        where: {
          shopId,
          referenceType: INVENTORY_NOTIFICATION_REFERENCE_TYPE,
          referenceId: { in: staleItemIds },
          readAt: null,
        },
        data: { readAt: new Date() },
      });
    }
  }
}


/**
 * Coerces Prisma Decimal / number / string â†’ plain JS number.
 * Returns 0 for null / undefined to avoid NaN propagation.
 */
const toNum = (v: Prisma.Decimal | number | string | null | undefined): number => {
  if (v == null)             return 0;
  if (typeof v === "number") return v;
  if (typeof v === "string") return Number(v);
  return v.toNumber();
};

const normalizeVariantId = (value?: string | null): string | null =>
  value?.trim() || null;

/**
 * Safely parses the JSON `OrderItem.selectedModifiers` column into the
 * { modifierId, quantity? } shape that resolveRecipeDemand expects.
 * Tolerant of null / legacy / malformed data — returns [] in those cases.
 */
export function parseSelectedModifiers(
  value: Prisma.JsonValue | null | undefined,
): Array<{ modifierId: string; quantity?: number }> {
  if (!Array.isArray(value)) return [];
  const result: Array<{ modifierId: string; quantity?: number }> = [];
  for (const entry of value) {
    if (entry == null || typeof entry !== "object" || Array.isArray(entry)) continue;
    const record = entry as Record<string, unknown>;
    const modifierId = record.modifierId;
    if (typeof modifierId !== "string" || modifierId.length === 0) continue;
    const quantity = record.quantity;
    result.push({
      modifierId,
      ...(typeof quantity === "number" ? { quantity } : {}),
    });
  }
  return result;
}

function resolveStockDelta(type: InventoryMovementType, quantity: number): Prisma.Decimal {
  if (quantity <= 0 && type !== InventoryMovementType.adjustment) {
    throw new AppError("Quantity must be positive", 400);
  }
  if (ADDITIVE_TYPES.has(type))    return new Prisma.Decimal(quantity);
  if (SUBTRACTIVE_TYPES.has(type)) return new Prisma.Decimal(-quantity);
  // reservation / reservation_release only touch reservedStock, not currentStock
  if (
    type === InventoryMovementType.reservation ||
    type === InventoryMovementType.reservation_release
  ) {
    throw new AppError(
      "Reservation movements are system-generated and cannot be created manually",
      400,
    );
  }
  if (type === InventoryMovementType.adjustment) return new Prisma.Decimal(quantity);
  throw new AppError("Unknown movement type", 400);
}

/** Strips undefined values so Prisma.update doesn't attempt null-overwriting defined fields. */
function cleanUndefined<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined),
  ) as Partial<T>;
}

// â”€â”€â”€ Mappers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

/**
 * Converts a raw Prisma InventoryItem to a safe API response shape.
 *
 * availableStock is clamped to 0 â€” reservedStock should never exceed currentStock,
 * but manual adjustments or DB inconsistencies could produce a negative value
 * that would confuse UI consumers.
 */
function mapInventoryItem(item: {
  id:              string;
  shopId:          string;
  sku:             string;
  name:            string;
  category:        string;
  unit:            string;
  currentStock:    Prisma.Decimal;
  reservedStock:   Prisma.Decimal;
  reorderPoint:    Prisma.Decimal;
  parLevel:        Prisma.Decimal;
  costPerUnit:     Prisma.Decimal;
  isActive:        boolean;
  createdAt:       Date;
  updatedAt:       Date;
  // âš  Fields below require schema migration
  supplierName?:    string | null;
  leadTimeDays?:    number | null;
  notes?:           string | null;
  lastRestockedAt?: Date | null;
  ingredientId?:    string | null;
}) {
  const currentStock  = toNum(item.currentStock);
  const reservedStock = toNum(item.reservedStock);

  return {
    id:              item.id,
    shopId:          item.shopId,
    sku:             item.sku,
    name:            item.name,
    category:        item.category,
    unit:            item.unit,
    currentStock,
    reservedStock,
    // Clamped to 0: reservation bugs or manual adjustments can produce negative
    availableStock:  Math.max(0, currentStock - reservedStock),
    reorderPoint:    toNum(item.reorderPoint),
    parLevel:        toNum(item.parLevel),
    costPerUnit:     toNum(item.costPerUnit),
    isActive:        item.isActive,
    ingredientId:    item.ingredientId    ?? null,
    supplierName:    item.supplierName    ?? null,
    leadTimeDays:    item.leadTimeDays    ?? null,
    notes:           item.notes           ?? null,
    lastRestockedAt: item.lastRestockedAt?.toISOString() ?? null,
    createdAt:       item.createdAt.toISOString(),
    updatedAt:       item.updatedAt.toISOString(),
  };
}

function mapMovement(movement: InventoryMovementWithActor) {
  return {
    id:            movement.id,
    shopId:        movement.shopId,
    itemId:        movement.itemId,
    type:          movement.type,
    quantity:      toNum(movement.quantity),
    unitCost:      movement.unitCost ? toNum(movement.unitCost) : null,
    notes:         movement.notes          ?? null,
    performedBy:   movement.createdBy.email ?? movement.createdBy.id,
    referenceId:   movement.referenceId    ?? null,
    referenceType: movement.referenceType  ?? null,
    createdAt:     movement.createdAt.toISOString(),
  };
}

function mapModifier(modifier: {
  id:                 string;
  shopId:             string;
  recipeId:           string | null;
  name:               string;
  type:               string;
  inventoryItemId:    string | null;
  oldInventoryItemId: string | null;
  newInventoryItemId: string | null;
  quantityDelta:      Prisma.Decimal;
  priceAdjustment:    Prisma.Decimal;
  isActive:           boolean;
  createdAt:          Date;
  updatedAt:          Date;
}) {
  return {
    id:                 modifier.id,
    shopId:             modifier.shopId,
    recipeId:           modifier.recipeId           ?? null,
    name:               modifier.name,
    type:               modifier.type,
    inventoryItemId:    modifier.inventoryItemId    ?? null,
    oldInventoryItemId: modifier.oldInventoryItemId ?? null,
    newInventoryItemId: modifier.newInventoryItemId ?? null,
    quantityDelta:      toNum(modifier.quantityDelta),
    priceAdjustment:    toNum(modifier.priceAdjustment),
    isActive:           modifier.isActive,
    createdAt:          modifier.createdAt.toISOString(),
    updatedAt:          modifier.updatedAt.toISOString(),
  };
}

function mapRecipe(recipe: RecipeWithRelations) {
  return {
    id:              recipe.id,
    shopId:          recipe.shopId,
    menuItemId:      recipe.menuItemId,
    variantId:       recipe.variantId      ?? null,
    yieldQuantity:   recipe.yieldQuantity,
    prepTimeMinutes: recipe.prepTimeMinutes ?? null,
    instructions:    recipe.instructions   ?? null,
    internalNotes:   recipe.internalNotes  ?? null,
    isActive:        recipe.isActive,
    createdAt:       recipe.createdAt.toISOString(),
    updatedAt:       recipe.updatedAt.toISOString(),
    variant:         recipe.variant ?? null,
    ingredients: recipe.ingredients
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((ing) => ({
        id:              ing.id,
        recipeId:        ing.recipeId,
        inventoryItemId: ing.inventoryItemId,
        quantity:        toNum(ing.quantity),
        unit:            ing.unit as RecipeInput["ingredients"][number]["unit"],
        wastageFactor:   toNum(ing.wastageFactor),
        isCritical:      ing.isCritical,
        sortOrder:       ing.sortOrder,
      })),
    modifiers: recipe.modifiers.map(mapModifier),
  };
}

// â”€â”€â”€ Recipe engine adapters â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function toInventorySnapshot(item: {
  id:            string;
  name:          string;
  unit:          string;
  currentStock:  Prisma.Decimal;
  reservedStock: Prisma.Decimal;
  costPerUnit:   Prisma.Decimal;
}): InventorySnapshot {
  return {
    id:            item.id,
    name:          item.name,
    unit:          item.unit as InventorySnapshot["unit"],
    currentStock:  toNum(item.currentStock),
    reservedStock: toNum(item.reservedStock),
    costPerUnit:   toNum(item.costPerUnit),
  };
}

function toModifierInput(
  modifier:          RecipeWithRelations["modifiers"][number],
  inventoryUnitById: Map<string, string>,
): ModifierInput {
  return {
    id:                   modifier.id,
    type:                 modifier.type as ModifierInput["type"],
    inventoryItemId:      modifier.inventoryItemId,
    inventoryItemUnit:    modifier.inventoryItemId
                           ? (inventoryUnitById.get(modifier.inventoryItemId) ?? null)
                           : null,
    oldInventoryItemId:   modifier.oldInventoryItemId,
    newInventoryItemId:   modifier.newInventoryItemId,
    newInventoryItemUnit: modifier.newInventoryItemId
                           ? (inventoryUnitById.get(modifier.newInventoryItemId) ?? null)
                           : null,
    quantityDelta:        toNum(modifier.quantityDelta),
    isActive:             modifier.isActive,
  };
}

function toRecipeInput(
  recipe:            RecipeWithRelations,
  inventoryUnitById: Map<string, string>,
): RecipeInput {
  return {
    id:            recipe.id,
    menuItemId:    recipe.menuItemId,
    variantId:     recipe.variantId,
    yieldQuantity: recipe.yieldQuantity,
    ingredients:   recipe.ingredients.map((ing) => ({
      inventoryItemId: ing.inventoryItemId,
      quantity:        toNum(ing.quantity),
      unit:            ing.unit as RecipeInput["ingredients"][number]["unit"],
      wastageFactor:   toNum(ing.wastageFactor),
      isCritical:      ing.isCritical,
    })),
    modifiers: recipe.modifiers.map((m) => toModifierInput(m, inventoryUnitById)),
  };
}

// â”€â”€â”€ Internal guards â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

async function assertUniqueInventorySku(
  tx:             PrismaTx,
  shopId:         string,
  sku:            string,
  excludeItemId?: string,
) {
  const existing = await tx.inventoryItem.findFirst({
    where:  { shopId, sku, ...(excludeItemId ? { NOT: { id: excludeItemId } } : {}) },
    select: { id: true },
  });
  if (existing) throw new AppError("An inventory item with this SKU already exists", 409);
}

async function assertInventoryItemsExist(
  tx:      PrismaTx,
  shopId:  string,
  itemIds: string[],
) {
  const unique = [...new Set(itemIds.filter(Boolean))];
  if (unique.length === 0) return;

  const count = await tx.inventoryItem.count({
    where: { shopId, id: { in: unique }, isActive: true },
  });
  if (count !== unique.length) {
    throw new AppError("One or more referenced inventory items were not found", 404);
  }
}

function findRecipe(
  recipes:    RecipeWithRelations[],
  menuItemId: string,
  variantId?: string | null,
): RecipeWithRelations | undefined {
  const normalized = normalizeVariantId(variantId);

  // 1. Exact variant match
  if (normalized) {
    const exact = recipes.find(
      (r) => r.menuItemId === menuItemId && r.variantId === normalized && r.isActive,
    );
    if (exact) return exact;
  }

  // 2. Base recipe (no variant)
  const base = recipes.find(
    (r) => r.menuItemId === menuItemId && !r.variantId && r.isActive,
  );
  if (base) return base;

  // 3. Any active recipe for this menu item (last resort)
  return recipes.find((r) => r.menuItemId === menuItemId && r.isActive);
}

/**
 * Acquires pessimistic row-level locks on the listed inventory items in a
 * consistent sorted order to prevent AB/BA deadlocks between concurrent
 * transactions. Uses a single batched query instead of N sequential round-trips.
 */
async function lockInventoryItems(tx: PrismaTx, itemIds: string[]) {
  if (itemIds.length === 0) return;
  const sorted = [...itemIds].sort(); // alphabetical â€” consistent ordering prevents deadlock
  await tx.$executeRaw`
    SELECT 1 FROM "InventoryItem"
    WHERE id IN (${Prisma.join(sorted)})
    FOR UPDATE
  `;
}

// â”€â”€â”€ Recipe upsert helper (shared by upsertRecipe + syncRecipes) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

async function upsertRecipeInTx(
  tx:         PrismaTx,
  shopId:     string,
  menuItemId: string,
  data:       UpsertRecipeDTO,
): Promise<RecipeWithRelations> {
  const variantId = normalizeVariantId(data.variantId);

  const menuItem = await tx.menuItem.findFirst({
    where:  { id: menuItemId, shopId },
    select: { id: true },
  });
  if (!menuItem) throw new AppError("Menu item not found", 404);

  if (variantId) {
    const variant = await tx.variant.findFirst({
      where:  { id: variantId, menuItemId, shopId },
      select: { id: true },
    });
    if (!variant) throw new AppError("Variant not found for this menu item", 404);
  }

  const ingredientItemIds = [...new Set(data.ingredients.map((i) => i.inventoryItemId))];
  const foundCount = await tx.inventoryItem.count({
    where: { shopId, id: { in: ingredientItemIds } },
  });
  if (foundCount !== ingredientItemIds.length) {
    throw new AppError("One or more inventory ingredients were not found", 404);
  }

  const existing = await tx.recipe.findFirst({
    where:  { shopId, menuItemId, variantId },
    select: { id: true },
  });

  const recipe = existing
    ? await tx.recipe.update({
        where: { id: existing.id },
        data:  {
          yieldQuantity:   data.yieldQuantity,
          prepTimeMinutes: data.prepTimeMinutes ?? null,
          instructions:    data.instructions   || null,
          internalNotes:   data.internalNotes  || null,
          isActive:        data.isActive,
        },
      })
    : await tx.recipe.create({
        data: {
          shopId,
          menuItemId,
          variantId,
          yieldQuantity:   data.yieldQuantity,
          prepTimeMinutes: data.prepTimeMinutes ?? null,
          instructions:    data.instructions   || null,
          internalNotes:   data.internalNotes  || null,
          isActive:        data.isActive,
        },
      });

  // Replace all ingredients atomically (delete + recreate)
  await tx.recipeIngredient.deleteMany({ where: { recipeId: recipe.id } });
  await tx.recipeIngredient.createMany({
    data: data.ingredients.map((ing) => ({
      recipeId:        recipe.id,
      shopId,
      inventoryItemId: ing.inventoryItemId,
      quantity:        new Prisma.Decimal(ing.quantity),
      unit:            ing.unit as RecipeInput["ingredients"][number]["unit"],
      wastageFactor:   new Prisma.Decimal(ing.wastageFactor),
      isCritical:      ing.isCritical,
      sortOrder:       ing.sortOrder,
    })),
  });

  return tx.recipe.findUniqueOrThrow({
    where:   { id: recipe.id },
    include: {
      ingredients: { orderBy: { sortOrder: "asc" } },
      modifiers:   true,
      variant:     { select: { id: true, sizeName: true } },
    },
  });
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Exported inventory lifecycle functions (called by OrdersService)
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

/**
 * STEP 1 â€” called inside createOrder transaction.
 *
 * Reserves ingredients for a new order by incrementing `reservedStock`.
 * Does NOT touch `currentStock` â€” stock is physically present but marked
 * as spoken for:  available = currentStock âˆ’ reservedStock.
 *
 * Non-fatal: if reservation partially fails (e.g. recipe doesn't exist yet)
 * the order still creates, but the operator may need to reject it manually.
 *
 * @param actorUserId  The User.id of the operator/customer placing the order.
 *                     Used as createdById on InventoryMovement records (FK-safe).
 */
export async function reserveOrderInventoryInTx(
  tx: PrismaTx,
  params: {
    shopId:      string;
    orderId:     string;
    actorUserId: string;
    orderItems:  Array<{
      menuItemId: string;
      variantId:  string | null;
      quantity:   number;
      modifiers?: Array<{ modifierId: string; quantity?: number }>;
    }>;
  },
): Promise<{ reserved: boolean; errors: string[] }> {
  const { shopId, orderId, actorUserId, orderItems } = params;

  // Idempotency â€” skip if reservation movements already exist for this order
  const alreadyReserved = await tx.inventoryMovement.count({
    where: {
      shopId,
      referenceId:   orderId,
      referenceType: "order",
      type:          RESERVATION_MOVEMENT,
    },
  });
  if (alreadyReserved > 0) {
    return { reserved: true, errors: [] };
  }

  const menuItemIds = [...new Set(orderItems.map((i) => i.menuItemId))];
  const recipes     = await tx.recipe.findMany({
    where:   { shopId, menuItemId: { in: menuItemIds }, isActive: true },
    include: {
      ingredients: { orderBy: { sortOrder: "asc" } },
      modifiers:   true,
      variant:     { select: { id: true, sizeName: true } },
    },
  });

  const ingredientItemIds = [
    ...new Set([
      ...recipes.flatMap((r) => r.ingredients.map((i) => i.inventoryItemId)),
      ...recipes.flatMap((r) =>
        r.modifiers.flatMap((m) =>
          [m.inventoryItemId, m.oldInventoryItemId, m.newInventoryItemId].filter(Boolean),
        ),
      ),
    ]),
  ] as string[];

  const inventoryItems = ingredientItemIds.length
    ? await tx.inventoryItem.findMany({
        where:  { shopId, id: { in: ingredientItemIds }, isActive: true },
        select: { id: true, name: true, unit: true, currentStock: true, reservedStock: true, costPerUnit: true },
      })
    : [];

  const inventoryById     = new Map(inventoryItems.map((i) => [i.id, toInventorySnapshot(i)]));
  const inventoryUnitById = new Map(inventoryItems.map((i) => [i.id, i.unit]));
  const requiredByItem    = new Map<string, number>();
  const errors:  string[] = [];

  for (const line of orderItems) {
    const recipe = findRecipe(recipes, line.menuItemId, line.variantId);
    if (!recipe) continue; // No recipe = no inventory tracking (intentional skip)

    try {
      const demand = resolveRecipeDemand(
        toRecipeInput(recipe, inventoryUnitById),
        inventoryById,
        line.quantity,
        (line.modifiers ?? []).map((m) => ({
          modifierId: m.modifierId,
          ...(m.quantity !== undefined ? { quantity: m.quantity } : {}),
        })),
        recipe.modifiers.map((m) => toModifierInput(m, inventoryUnitById)),
      );
      for (const row of demand) {
        requiredByItem.set(
          row.inventoryItemId,
          (requiredByItem.get(row.inventoryItemId) ?? 0) + row.quantity,
        );
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : "Demand resolution failed");
    }
  }

  if (errors.length > 0) return { reserved: false, errors };
  if (requiredByItem.size === 0) return { reserved: true, errors: [] };

  const requiredItemIds = [...requiredByItem.keys()];
  await lockInventoryItems(tx, requiredItemIds);

  // Re-fetch after lock to get current committed values
  const lockedItems = await tx.inventoryItem.findMany({
    where:  { shopId, id: { in: requiredItemIds } },
    select: { id: true, name: true, unit: true, currentStock: true, reservedStock: true },
  });
  const lockedById = new Map(lockedItems.map((i) => [i.id, i]));

  // Soft availability check â€” warn but do NOT block order creation.
  // The operator sees the warning and can reject the order if needed.
  for (const [itemId, requiredQty] of requiredByItem.entries()) {
    const item = lockedById.get(itemId);
    if (!item) { errors.push(`Inventory item ${itemId} not found`); continue; }

    const available = toNum(item.currentStock) - toNum(item.reservedStock);
    if (available < requiredQty) {
      errors.push(
        `Low stock for "${item.name}": need ${requiredQty.toFixed(4)} ${item.unit}, ` +
        `available ${Math.max(0, available).toFixed(4)} ${item.unit}`,
      );
    }
  }

  // Write reservation records even when soft-check warned â€” operator decides
  for (const [itemId, qty] of requiredByItem.entries()) {
    const decimalQty = new Prisma.Decimal(qty);

    await tx.inventoryItem.update({
      where: { id: itemId },
      data:  { reservedStock: { increment: decimalQty } },
    });

    await tx.inventoryMovement.create({
      data: {
        shopId,
        itemId,
        type:          RESERVATION_MOVEMENT,
        quantity:      decimalQty,
        // âœ… actorUserId is always a valid User.id (operator/customer who placed the order)
        // â€” never a hardcoded "system" string that would violate the FK constraint.
        createdById:   actorUserId,
        referenceId:   orderId,
        referenceType: "order",
        notes:         `Stock reserved for order ${orderId}`,
      },
    });
  }

  return { reserved: true, errors };
}

/**
 * STEP 2 â€” called when order transitions to "preparing".
 *
 * Converts reservations to actual consumption:
 *   â€¢ Decrements currentStock  by the reserved quantity
 *   â€¢ Decrements reservedStock by the reserved quantity
 *   â€¢ Writes consumption InventoryMovement records for audit trail
 *
 * Uses existing reservation movements as the source of truth so consumption
 * exactly matches what was reserved.
 */
export async function consumeReservedInventoryInTx(
  tx: PrismaTx,
  params: {
    shopId:       string;
    orderId:      string;
    actorUserId:  string;
    performedBy?: string;
  },
): Promise<{ applied: boolean; alreadyProcessed: boolean; movementCount: number; errors: string[] }> {
  const { shopId, orderId, actorUserId, performedBy } = params;

  // Idempotency
  const alreadyConsumed = await tx.inventoryMovement.count({
    where: {
      shopId,
      referenceId:   orderId,
      referenceType: "order",
      type:          InventoryMovementType.consumption,
    },
  });
  if (alreadyConsumed > 0) {
    return { applied: false, alreadyProcessed: true, movementCount: 0, errors: [] };
  }

  const reservationMovements = await tx.inventoryMovement.findMany({
    where:  { shopId, referenceId: orderId, referenceType: "order", type: RESERVATION_MOVEMENT },
    select: { itemId: true, quantity: true },
  });

  if (reservationMovements.length === 0) {
    // No reservation found â€” fall back to recalculating demand from order items
    return deductOrderInventoryInTx(tx, {
      shopId,
      orderId,
      actorUserId,
      ...(performedBy !== undefined ? { performedBy } : {}),
    });
  }

  // Aggregate per item (multiple reservation rows for the same item are summed)
  const qtyByItem = new Map<string, Prisma.Decimal>();
  for (const mov of reservationMovements) {
    const existing = qtyByItem.get(mov.itemId) ?? new Prisma.Decimal(0);
    qtyByItem.set(mov.itemId, existing.add(mov.quantity));
  }

  const itemIds = [...qtyByItem.keys()];
  await lockInventoryItems(tx, itemIds);

  const lockedItems = await tx.inventoryItem.findMany({
    where:  { shopId, id: { in: itemIds } },
    select: { id: true, name: true, unit: true, currentStock: true, reservedStock: true },
  });
  const lockedById = new Map(lockedItems.map((i) => [i.id, i]));
  const errors: string[] = [];

  // Hard stock check â€” throw if currentStock is genuinely insufficient
  for (const [itemId, qty] of qtyByItem.entries()) {
    const item = lockedById.get(itemId);
    if (!item) { errors.push(`Inventory item ${itemId} no longer exists`); continue; }

    if (new Prisma.Decimal(toNum(item.currentStock)).lt(qty)) {
      errors.push(
        `Insufficient stock for "${item.name}": ` +
        `need ${qty.toFixed(4)} ${item.unit}, ` +
        `have ${toNum(item.currentStock).toFixed(4)} ${item.unit}`,
      );
    }
  }

  if (errors.length > 0) {
    return { applied: false, alreadyProcessed: false, movementCount: 0, errors };
  }

  let movementCount = 0;
  for (const [itemId, qty] of qtyByItem.entries()) {
    await tx.inventoryItem.update({
      where: { id: itemId },
      data:  {
        currentStock:  { decrement: qty },
        reservedStock: { decrement: qty },
      },
    });

    await tx.inventoryMovement.create({
      data: {
        shopId,
        itemId,
        type:          InventoryMovementType.consumption,
        quantity:      qty,
        createdById:   actorUserId,
        referenceId:   orderId,
        referenceType: "order",
        notes:         performedBy
                         ? `Order consumption by ${performedBy}`
                         : `Order consumption (${orderId})`,
      },
    });

    movementCount += 1;
  }

  return { applied: true, alreadyProcessed: false, movementCount, errors: [] };
}

/**
 * CANCELLATION â€” called when order is cancelled before it reaches "preparing".
 *
 * Releases the ingredient reservation without consuming stock.
 * Food was never made; ingredients return to the available pool.
 *
 * @param actorUserId  The User.id of the operator who cancelled the order.
 */
export async function releaseReservedInventoryInTx(
  tx: PrismaTx,
  params: { shopId: string; orderId: string; actorUserId: string },
): Promise<void> {
  const { shopId, orderId, actorUserId } = params;

  // Idempotency
  const alreadyReleased = await tx.inventoryMovement.count({
    where: {
      shopId,
      referenceId:   orderId,
      referenceType: "order",
      type:          RESERVATION_RELEASE_MOVEMENT,
    },
  });
  if (alreadyReleased > 0) return;

  const reservationMovements = await tx.inventoryMovement.findMany({
    where:  { shopId, referenceId: orderId, referenceType: "order", type: RESERVATION_MOVEMENT },
    select: { itemId: true, quantity: true },
  });

  if (reservationMovements.length === 0) return; // nothing was reserved

  const qtyByItem = new Map<string, Prisma.Decimal>();
  for (const mov of reservationMovements) {
    const existing = qtyByItem.get(mov.itemId) ?? new Prisma.Decimal(0);
    qtyByItem.set(mov.itemId, existing.add(mov.quantity));
  }

  const itemIds = [...qtyByItem.keys()];
  await lockInventoryItems(tx, itemIds);

  for (const [itemId, qty] of qtyByItem.entries()) {
    await tx.inventoryItem.update({
      where: { id: itemId },
      data:  { reservedStock: { decrement: qty } },
    });

    await tx.inventoryMovement.create({
      data: {
        shopId,
        itemId,
        type:          RESERVATION_RELEASE_MOVEMENT,
        quantity:      qty,
        createdById:   actorUserId,
        referenceId:   orderId,
        referenceType: "order",
        notes:         `Reservation released â€” order ${orderId} cancelled`,
      },
    });
  }
}

/**
 * LATE CANCELLATION RESTOCK — called when an order is cancelled AFTER its
 * ingredients were already consumed (status was preparing/ready/dispatched).
 *
 * Creates compensating inbound movements that credit the consumed quantities
 * back to currentStock, so inventory never silently drifts. Idempotent via a
 * dedicated referenceType so it can't double-credit on retries.
 *
 * @returns the number of items restocked (0 if nothing was consumed).
 */
export async function restockConsumedInventoryInTx(
  tx: PrismaTx,
  params: { shopId: string; orderId: string; actorUserId: string; performedBy?: string },
): Promise<{ restocked: boolean; itemCount: number }> {
  const { shopId, orderId, actorUserId, performedBy } = params;

  // Idempotency — never restock the same cancellation twice.
  const alreadyRestocked = await tx.inventoryMovement.count({
    where: { shopId, referenceId: orderId, referenceType: "order_cancellation_restock" },
  });
  if (alreadyRestocked > 0) return { restocked: false, itemCount: 0 };

  // What was actually consumed for this order?
  const consumptionMovements = await tx.inventoryMovement.findMany({
    where:  { shopId, referenceId: orderId, referenceType: "order", type: InventoryMovementType.consumption },
    select: { itemId: true, quantity: true },
  });
  if (consumptionMovements.length === 0) return { restocked: false, itemCount: 0 };

  const qtyByItem = new Map<string, Prisma.Decimal>();
  for (const mov of consumptionMovements) {
    const existing = qtyByItem.get(mov.itemId) ?? new Prisma.Decimal(0);
    qtyByItem.set(mov.itemId, existing.add(mov.quantity));
  }

  const itemIds = [...qtyByItem.keys()];
  await lockInventoryItems(tx, itemIds);

  // Only credit back items that still exist.
  const existingItems = await tx.inventoryItem.findMany({
    where: { shopId, id: { in: itemIds } },
    select: { id: true },
  });
  const existingIds = new Set(existingItems.map((i) => i.id));

  let itemCount = 0;
  for (const [itemId, qty] of qtyByItem.entries()) {
    if (!existingIds.has(itemId)) continue;

    await tx.inventoryItem.update({
      where: { id: itemId },
      data:  { currentStock: { increment: qty } },
    });

    await tx.inventoryMovement.create({
      data: {
        shopId,
        itemId,
        type:          InventoryMovementType.adjustment,
        quantity:      qty,
        createdById:   actorUserId,
        referenceId:   orderId,
        referenceType: "order_cancellation_restock",
        notes:         performedBy
                         ? `Auto-restock — order ${orderId} cancelled after consumption (by ${performedBy})`
                         : `Auto-restock — order ${orderId} cancelled after consumption`,
      },
    });
    itemCount += 1;
  }

  return { restocked: itemCount > 0, itemCount };
}

/**
 * Fallback direct deduction (no prior reservation).
 * Used when consumeReservedInventoryInTx finds no reservation records,
 * or when an explicit deduction is requested from the operator dashboard.
 */
export async function deductOrderInventoryInTx(
  tx: PrismaTx,
  params: {
    shopId:       string;
    orderId:      string;
    actorUserId:  string;
    performedBy?: string;
    lines?:       OrderInventoryDeductionDTO["lines"];
  },
): Promise<{ applied: boolean; alreadyProcessed: boolean; movementCount: number; errors: string[] }> {
  const { shopId, orderId, actorUserId, performedBy, lines } = params;

  // Idempotency
  const existingMovements = await tx.inventoryMovement.count({
    where: {
      shopId,
      referenceId:   orderId,
      referenceType: "order",
      type:          InventoryMovementType.consumption,
    },
  });
  if (existingMovements > 0) {
    return { applied: false, alreadyProcessed: true, movementCount: 0, errors: [] };
  }

  const order = await tx.order.findFirst({
    where:   { id: orderId, shopId },
    include: { items: true },
  });
  if (!order) throw new AppError("Order not found", 404);

  const orderLines =
    lines && lines.length > 0
      ? lines.map((l) => ({
          menuItemId: l.menuItemId,
          variantId:  normalizeVariantId(l.variantId),
          quantity:   l.quantity,
          modifiers:  l.modifiers ?? [],
        }))
      : order.items.map((item) => ({
          menuItemId: item.menuItemId,
          variantId:  item.variantId,
          quantity:   item.quantity,
          modifiers:  parseSelectedModifiers(item.selectedModifiers),
        }));

  if (orderLines.length === 0) {
    throw new AppError("Order has no inventory-tracked lines to deduct", 400);
  }

  const menuItemIds = [...new Set(orderLines.map((l) => l.menuItemId))];
  const recipes     = await tx.recipe.findMany({
    where:   { shopId, menuItemId: { in: menuItemIds }, isActive: true },
    include: {
      ingredients: { orderBy: { sortOrder: "asc" } },
      modifiers:   true,
      variant:     { select: { id: true, sizeName: true } },
    },
  });

  const ingredientItemIds = [
    ...new Set([
      ...recipes.flatMap((r) => r.ingredients.map((i) => i.inventoryItemId)),
      ...recipes.flatMap((r) =>
        r.modifiers.flatMap((m) =>
          [m.inventoryItemId, m.oldInventoryItemId, m.newInventoryItemId].filter(Boolean),
        ),
      ),
    ]),
  ] as string[];

  if (ingredientItemIds.length === 0) {
    // No inventory items linked to any recipe — shop doesn't use inventory tracking.
    // Skip deduction to avoid blocking the order status transition.
    return { applied: true, alreadyProcessed: false, movementCount: 0, errors: [] };
  }

  const inventoryItems = ingredientItemIds.length
    ? await tx.inventoryItem.findMany({
        where: { shopId, id: { in: ingredientItemIds }, isActive: true },
      })
    : [];

  const inventoryById     = new Map(inventoryItems.map((i) => [i.id, toInventorySnapshot(i)]));
  const inventoryUnitById = new Map(inventoryItems.map((i) => [i.id, i.unit]));
  const requiredByItem    = new Map<string, number>();
  const errors: string[] = [];

  for (const line of orderLines) {
    const recipe = findRecipe(recipes, line.menuItemId, line.variantId);
    if (!recipe) {
      errors.push(
        `No active recipe for menu item ${line.menuItemId}` +
        (line.variantId ? ` variant ${line.variantId}` : ""),
      );
      continue;
    }

    try {
      const demand = resolveRecipeDemand(
        toRecipeInput(recipe, inventoryUnitById),
        inventoryById,
        line.quantity,
        line.modifiers.map((m) => ({
          modifierId: m.modifierId,
          ...(m.quantity !== undefined ? { quantity: m.quantity } : {}),
        })),
        recipe.modifiers.map((m) => toModifierInput(m, inventoryUnitById)),
      );
      for (const row of demand) {
        requiredByItem.set(
          row.inventoryItemId,
          (requiredByItem.get(row.inventoryItemId) ?? 0) + row.quantity,
        );
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : "Failed to resolve recipe demand");
    }
  }

  if (errors.length > 0) {
    return { applied: false, alreadyProcessed: false, movementCount: 0, errors };
  }

  const requiredItemIds = [...requiredByItem.keys()];
  await lockInventoryItems(tx, requiredItemIds);

  const lockedItems = requiredItemIds.length
    ? await tx.inventoryItem.findMany({ where: { shopId, id: { in: requiredItemIds } } })
    : [];
  const lockedById = new Map(lockedItems.map((i) => [i.id, i]));

  for (const [itemId, requiredQty] of requiredByItem.entries()) {
    const item = lockedById.get(itemId);
    if (!item) { errors.push(`Inventory item ${itemId} no longer exists`); continue; }

    if (toNum(item.currentStock) < requiredQty) {
      errors.push(
        `Insufficient stock for "${item.name}": ` +
        `need ${requiredQty.toFixed(4)} ${item.unit}, ` +
        `have ${toNum(item.currentStock).toFixed(4)} ${item.unit}`,
      );
    }
  }

  if (errors.length > 0) {
    return { applied: false, alreadyProcessed: false, movementCount: 0, errors };
  }

  let movementCount = 0;
  for (const [itemId, requiredQty] of requiredByItem.entries()) {
    const qty = new Prisma.Decimal(requiredQty);

    await tx.inventoryItem.update({
      where: { id: itemId },
      data:  { currentStock: { decrement: qty } },
    });

    await tx.inventoryMovement.create({
      data: {
        shopId,
        itemId,
        type:          InventoryMovementType.consumption,
        quantity:      qty,
        createdById:   actorUserId,
        referenceId:   orderId,
        referenceType: "order",
        notes:         performedBy
                         ? `Order deduction by ${performedBy}`
                         : `Order deduction (${orderId})`,
      },
    });

    movementCount += 1;
  }

  return { applied: true, alreadyProcessed: false, movementCount, errors: [] };
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// InventoryService
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

class InventoryService {
  // â”€â”€ Items â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  async createItem(data: CreateItemDTO) {
    const item = await prisma.$transaction(async (tx) => {
      await assertUniqueInventorySku(tx, data.shopId, data.sku);

      // âš  supplierName / leadTimeDays / notes require schema migration (see file header)
      return tx.inventoryItem.create({
        data: {
          shopId:       data.shopId,
          name:         data.name,
          sku:          data.sku,
          category:     data.category,
          unit:         data.unit,
          currentStock: new Prisma.Decimal(data.currentStock),
          costPerUnit:  new Prisma.Decimal(data.costPerUnit),
          reorderPoint: new Prisma.Decimal(data.reorderPoint),
          parLevel:     new Prisma.Decimal(data.parLevel),
          isActive:     data.isActive,
          ingredientId: data.ingredientId ?? null,
          // Fields below are silently omitted until schema migration is applied.
          // Uncomment after running: npx prisma migrate dev
          // supplierName: data.supplierName || null,
          // leadTimeDays: data.leadTimeDays ?? null,
          // notes:        data.notes        || null,
        },
      });
    });

    await syncInventoryAlertNotifications(data.shopId, [item.id]);
    return mapInventoryItem(item);
  }

  async getItemById(shopId: string, itemId: string) {
    const item = await prisma.inventoryItem.findFirst({ where: { id: itemId, shopId } });
    if (!item) throw new AppError("Item not found", 404);
    return mapInventoryItem(item);
  }

  async updateItem(shopId: string, itemId: string, data: UpdateItemDTO) {
    const updated = await prisma.$transaction(async (tx) => {
      const item = await tx.inventoryItem.findFirst({ where: { id: itemId, shopId } });
      if (!item) throw new AppError("Item not found", 404);

      // Build a clean update payload â€” strip undefined so we never accidentally
      // null-out fields the caller didn't intend to change.
      const cleaned = cleanUndefined(data) as Record<string, unknown>;

      if (cleaned.sku !== undefined) {
        await assertUniqueInventorySku(tx, shopId, String(cleaned.sku), itemId);
      }

      // Convert numeric fields to Decimal for DB precision
      if (cleaned.costPerUnit  !== undefined) cleaned.costPerUnit  = new Prisma.Decimal(Number(cleaned.costPerUnit));
      if (cleaned.reorderPoint !== undefined) cleaned.reorderPoint = new Prisma.Decimal(Number(cleaned.reorderPoint));
      if (cleaned.parLevel     !== undefined) cleaned.parLevel     = new Prisma.Decimal(Number(cleaned.parLevel));

      // Remove supplier/notes fields until schema migration applied
      delete cleaned.supplierName;
      delete cleaned.leadTimeDays;
      delete cleaned.notes;
      // Uncomment after migration:
      // if (cleaned.supplierName !== undefined) cleaned.supplierName = cleaned.supplierName || null;
      // if (cleaned.notes        !== undefined) cleaned.notes        = cleaned.notes        || null;

      return tx.inventoryItem.update({ where: { id: itemId }, data: cleaned });
    });

    await syncInventoryAlertNotifications(shopId, [itemId]);
    return mapInventoryItem(updated);
  }

  /**
   * Paginated item list with DB-side stockStatus filtering.
   *
   * All three stock statuses are pushed into the WHERE clause so the DB applies
   * the filter BEFORE the LIMIT/cursor â€” this prevents a page of 50 items being
   * entirely wrong-status items and returning 0 useful results.
   *
   * For low_stock the cross-column comparison (currentStock <= reorderPoint)
   * cannot be expressed in Prisma's where object, so we use a raw SQL path
   * for that status only.
   */
  async getItemsByShop(shopId: string, query: GetItemsQueryDTO) {
    const { search, category, stockStatus, includeInactive, cursor, limit, sortBy, sortOrder } =
      query;
    const take = Math.min(limit, 100);

    // â”€â”€ Low-stock: raw SQL path â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    if (stockStatus === StockStatus.low_stock) {
      // OFFSET pagination is acceptable here:
      // - low_stock items are typically a small fraction of the catalogue
      // - Cross-column keyset pagination would require a schema index on
      //   (currentStock, reorderPoint) â€” not currently present
      const offset = cursor ? await this.#resolveOffsetForCursor(shopId, cursor, query) : 0;

      // âœ… Fixed: when includeInactive=true, we show ALL items (active + inactive).
      //    When includeInactive=false (default), we show only active items.
      //    Previous code used `AND "isActive" = ${!includeInactive}` which
      //    inverted the filter â€” showing ONLY inactive when includeInactive=true.
      const activeFilter      = includeInactive ? Prisma.empty : Prisma.sql`AND "isActive" = true`;
      const categoryFilter    = category ? Prisma.sql`AND category = ${category}::"InventoryCategory"` : Prisma.empty;
      const searchFilter      = search
        ? Prisma.sql`AND (name ILIKE ${"%" + search + "%"} OR sku ILIKE ${"%" + search + "%"})`
        : Prisma.empty;
      const sortCol = Prisma.raw(`"${sortBy}"`);
      const sortDir = Prisma.raw(sortOrder.toUpperCase());

      const [items, countResult] = await Promise.all([
        prisma.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "InventoryItem"
          WHERE "shopId" = ${shopId}
            ${activeFilter}
            ${categoryFilter}
            ${searchFilter}
            AND "currentStock" > 0
            AND "currentStock" <= "reorderPoint"
            AND "reorderPoint" > 0
          ORDER BY ${sortCol} ${sortDir}
          LIMIT ${take} OFFSET ${offset}
        `,
        prisma.$queryRaw<[{ count: bigint }]>`
          SELECT COUNT(*)::bigint AS count FROM "InventoryItem"
          WHERE "shopId" = ${shopId}
            ${activeFilter}
            ${categoryFilter}
            ${searchFilter}
            AND "currentStock" > 0
            AND "currentStock" <= "reorderPoint"
            AND "reorderPoint" > 0
        `,
      ]);

      const ids       = items.map((i) => i.id);
      const fullItems = ids.length
        ? await prisma.inventoryItem.findMany({
            where:   { id: { in: ids } },
            orderBy: { [sortBy]: sortOrder },
          })
        : [];

      return {
        items:      fullItems.map(mapInventoryItem),
        total:      Number(countResult[0]?.count ?? 0),
        nextCursor: fullItems.length === take ? (fullItems[fullItems.length - 1]?.id ?? null) : null,
        limit:      take,
      };
    }

    // â”€â”€ Standard Prisma path for all other statuses â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const where: Prisma.InventoryItemWhereInput = {
      shopId,
      ...(includeInactive ? {} : { isActive: true }),
      ...(category ? { category } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { sku:  { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(stockStatus === StockStatus.out_of_stock
        ? { currentStock: { lte: new Prisma.Decimal(0) } }
        : stockStatus === StockStatus.in_stock
        ? { currentStock: { gt:  new Prisma.Decimal(0) } }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.inventoryItem.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        take,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
      prisma.inventoryItem.count({ where }),
    ]);

    return {
      items:      items.map(mapInventoryItem),
      total,
      nextCursor: items.length === take ? (items[items.length - 1]?.id ?? null) : null,
      limit:      take,
    };
  }

  /**
   * Resolve OFFSET for a cursor in the low_stock raw SQL path.
   * Finds the 1-based row number of the cursor item and returns it as the
   * offset so the next page starts immediately after.
   */
  async #resolveOffsetForCursor(
    shopId:  string,
    cursor:  string,
    query:   GetItemsQueryDTO,
  ): Promise<number> {
    const { includeInactive, category, search, sortBy, sortOrder } = query;
    const activeFilter   = includeInactive ? Prisma.empty : Prisma.sql`AND "isActive" = true`;
    const categoryFilter = category ? Prisma.sql`AND category = ${category}::"InventoryCategory"` : Prisma.empty;
    const searchFilter   = search
      ? Prisma.sql`AND (name ILIKE ${"%" + search + "%"} OR sku ILIKE ${"%" + search + "%"})`
      : Prisma.empty;
    const sortCol = Prisma.raw(`"${sortBy}"`);
    const sortDir = Prisma.raw(sortOrder.toUpperCase());

    const result = await prisma.$queryRaw<[{ rn: bigint }?]>`
      SELECT rn FROM (
        SELECT id, ROW_NUMBER() OVER (ORDER BY ${sortCol} ${sortDir}) AS rn
        FROM "InventoryItem"
        WHERE "shopId" = ${shopId}
          ${activeFilter}
          ${categoryFilter}
          ${searchFilter}
          AND "currentStock" > 0
          AND "currentStock" <= "reorderPoint"
          AND "reorderPoint" > 0
      ) ranked
      WHERE id = ${cursor}
    `;

    return result[0] ? Number(result[0].rn) : 0;
  }

  async getStats(shopId: string) {
    const [
      aggregate,
      outOfStockCount,
      lowStockResult,
      lowStockItems,
      outOfStockItems,
      stockValueResult,
    ] = await Promise.all([
      prisma.inventoryItem.aggregate({
        _count: true,
        where:  { shopId, isActive: true },
      }),
      prisma.inventoryItem.count({
        where: { shopId, isActive: true, currentStock: { lte: new Prisma.Decimal(0) } },
      }),
      prisma.$queryRaw<[{ count: bigint }]>`
        SELECT COUNT(*)::bigint AS count
        FROM "InventoryItem"
        WHERE "shopId"       = ${shopId}
          AND "isActive"     = true
          AND "currentStock" > 0
          AND "currentStock" <= "reorderPoint"
          AND "reorderPoint" > 0
      `,
      prisma.$queryRaw<Array<{
        id: string; name: string; sku: string;
        currentStock: Prisma.Decimal; reorderPoint: Prisma.Decimal; unit: string;
      }>>`
        SELECT id, name, sku, "currentStock", "reorderPoint", unit
        FROM "InventoryItem"
        WHERE "shopId"       = ${shopId}
          AND "isActive"     = true
          AND "currentStock" > 0
          AND "currentStock" <= "reorderPoint"
          AND "reorderPoint" > 0
        ORDER BY ("currentStock" / NULLIF("reorderPoint", 0)) ASC
        LIMIT 20
      `,
      prisma.inventoryItem.findMany({
        where:   { shopId, isActive: true, currentStock: { lte: new Prisma.Decimal(0) } },
        orderBy: { name: "asc" },
        take:    20,
      }),
      prisma.$queryRaw<[{ total: Prisma.Decimal | null }]>`
        SELECT SUM("currentStock" * "costPerUnit") AS total
        FROM "InventoryItem"
        WHERE "shopId" = ${shopId} AND "isActive" = true
      `,
    ]);

    const totalItems    = aggregate._count;
    const lowStockCount = Number(lowStockResult[0]?.count ?? 0);

    // Clamp inStock to 0 â€” shouldn't go negative but guards against any data
    // inconsistency from manual adjustments producing negative currentStock.
    const inStockCount = Math.max(0, totalItems - outOfStockCount - lowStockCount);

    return {
      totalItems,
      inStock:         inStockCount,
      lowStock:        lowStockCount,
      outOfStock:      outOfStockCount,
      totalStockValue: toNum(stockValueResult[0]?.total),
      lowStockItems: lowStockItems.map((item) => ({
        id:           item.id,
        name:         item.name,
        sku:          item.sku,
        unit:         item.unit,
        currentStock: toNum(item.currentStock),
        reorderPoint: toNum(item.reorderPoint),
      })),
      outOfStockItems: outOfStockItems.map(mapInventoryItem),
    };
  }

  /**
   * Consumption-based forecast. Average daily usage is derived from ACTUAL
   * `consumption` movements over a trailing window (default 30 days), not from
   * the par-level gap. days-remaining = currentStock / avgDailyConsumption.
   */
  async getForecast(shopId: string, windowDays = 30) {
    const safeWindow = Math.min(Math.max(windowDays, 7), 180);
    const since = new Date();
    since.setDate(since.getDate() - safeWindow);

    const [items, consumption] = await Promise.all([
      prisma.inventoryItem.findMany({
        where: { shopId, isActive: true },
        select: {
          id: true, name: true, sku: true, unit: true,
          currentStock: true, reorderPoint: true, parLevel: true,
        },
      }),
      prisma.inventoryMovement.groupBy({
        by: ["itemId"],
        where: {
          shopId,
          type: InventoryMovementType.consumption,
          createdAt: { gte: since },
        },
        _sum: { quantity: true },
      }),
    ]);

    const consumedByItem = new Map<string, number>();
    for (const row of consumption) {
      consumedByItem.set(row.itemId, toNum(row._sum.quantity));
    }

    return items.map((item) => {
      const currentStock = toNum(item.currentStock);
      const reorderPoint = toNum(item.reorderPoint);
      const parLevel = toNum(item.parLevel);
      const totalConsumed = consumedByItem.get(item.id) ?? 0;
      const dailyConsumption = totalConsumed / safeWindow;
      const daysRemaining =
        dailyConsumption > 0 ? Math.floor(currentStock / dailyConsumption) : null;

      return {
        id: item.id,
        name: item.name,
        sku: item.sku,
        unit: item.unit,
        currentStock,
        reorderPoint,
        parLevel,
        dailyConsumption: Number(dailyConsumption.toFixed(2)),
        estimatedDaysRemaining: daysRemaining, // null = no recent consumption
        suggestedReorder: Math.max(0, parLevel - currentStock),
      };
    });
  }

  // â”€â”€ Movements â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  async createMovement(data: CreateMovementDTO) {
    // Reservation/release are system-generated â€” block manual creation
    if (
      data.type === InventoryMovementType.reservation ||
      data.type === InventoryMovementType.reservation_release
    ) {
      throw new AppError(
        "Reservation movements are system-generated and cannot be created manually",
        400,
      );
    }

    const delta = resolveStockDelta(data.type, data.quantity);

    const item = await prisma.$transaction(async (tx) => {
      // Pessimistic lock before any read-modify-write
      await tx.$executeRaw`SELECT 1 FROM "InventoryItem" WHERE id = ${data.itemId} FOR UPDATE`;

      const currentItem = await tx.inventoryItem.findFirst({
        where: { id: data.itemId, shopId: data.shopId },
      });
      if (!currentItem)          throw new AppError("Item not found", 404);
      if (!currentItem.isActive) throw new AppError("Cannot adjust stock on inactive item", 400);

      if (delta.lt(0)) {
        // Atomic check-and-decrement prevents negative stock
        const subtractQty = delta.abs();
        const updated     = await tx.inventoryItem.updateMany({
          where: { id: data.itemId, currentStock: { gte: subtractQty } },
          data:  { currentStock: { decrement: subtractQty } },
        });
        if (updated.count === 0) throw new AppError("Insufficient stock", 400);
      } else {
        await tx.inventoryItem.update({
          where: { id: data.itemId },
          data:  { currentStock: { increment: delta } },
        });
      }

      // Weighted-average cost (WAC) update on purchase
      if (data.type === InventoryMovementType.purchase && data.unitCost != null) {
        const incomingQty   = new Prisma.Decimal(data.quantity);
        const incomingCost  = new Prisma.Decimal(data.unitCost);
        const prevTotal     = currentItem.currentStock.mul(currentItem.costPerUnit);
        const newTotal      = prevTotal.add(incomingQty.mul(incomingCost));
        const newTotalQty   = currentItem.currentStock.add(incomingQty);
        const newAvgCost    = newTotalQty.gt(0) ? newTotal.div(newTotalQty) : incomingCost;

        await tx.inventoryItem.update({
          where: { id: data.itemId },
          data:  {
            costPerUnit: newAvgCost.toDecimalPlaces(4),
            // âš  lastRestockedAt requires schema migration â€” uncomment after applying it
            // lastRestockedAt: new Date(),
          },
        });
      }

      await tx.inventoryMovement.create({
        data: {
          shopId:        data.shopId,
          itemId:        data.itemId,
          type:          data.type as unknown as PrismaInventoryMovementType,
          quantity:      new Prisma.Decimal(data.quantity),
          unitCost:      data.unitCost != null ? new Prisma.Decimal(data.unitCost) : null,
          createdById:   data.createdById,
          referenceId:   data.referenceId   ?? null,
          referenceType: data.referenceType ?? null,
          notes:         data.notes         ?? null,
        },
      });

      return tx.inventoryItem.findUniqueOrThrow({ where: { id: data.itemId } });
    });

    await syncInventoryAlertNotifications(data.shopId, [data.itemId]);
    return mapInventoryItem(item);
  }

  async getMovementsByShop(shopId: string, query: GetMovementsQueryDTO) {
    const { itemId, type, cursor, limit, sortOrder } = query;
    const take = Math.min(limit, 100);

    const prismaMovementType = type as PrismaInventoryMovementType | undefined;

    const rows: InventoryMovementWithActor[] = await prisma.inventoryMovement.findMany({
      where: {
        shopId,
        ...(itemId ? { itemId } : {}),
        ...(prismaMovementType ? { type: prismaMovementType } : {}),
      },
      include: { createdBy: { select: { id: true, email: true } } },
      orderBy: { createdAt: sortOrder },
      take,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    return rows.map(mapMovement);
  }

  // â”€â”€ Recipes â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  async getRecipes(shopId: string, query: GetRecipesQueryDTO) {
    const recipes = await prisma.recipe.findMany({
      where: {
        shopId,
        ...(query.menuItemId ? { menuItemId: query.menuItemId } : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        ingredients: { orderBy: { sortOrder: "asc" } },
        modifiers:   true,
        variant:     { select: { id: true, sizeName: true } },
      },
    });
    return recipes.map(mapRecipe);
  }

  async upsertRecipe(shopId: string, data: UpsertRecipeDTO) {
    const recipe = await prisma.$transaction((tx) =>
      upsertRecipeInTx(tx, shopId, data.menuItemId, data),
    );
    return mapRecipe(recipe);
  }

  async syncRecipes(shopId: string, data: SyncRecipesDTO) {
    const recipes = await prisma.$transaction(async (tx) => {
      // Snapshot the existing recipe count ONCE inside the transaction to avoid
      // a TOCTOU race between the count query and the delete below.
      const existingCount = await tx.recipe.count({
        where: { shopId, menuItemId: data.menuItemId },
      });

      // Guard: refuse to reduce recipes while the menu item has active orders.
      // This prevents a mid-service recipe change from breaking in-flight consumption.
      if (data.recipes.length < existingCount) {
        const activeOrderCount = await tx.order.count({
          where: {
            shopId,
            status: { in: ["new", "accepted", "preparing"] },
            items:  { some: { menuItemId: data.menuItemId } },
          },
        });
        if (activeOrderCount > 0) {
          throw new AppError(
            `Cannot remove recipes for a menu item with ${activeOrderCount} active order(s). ` +
            "Complete or cancel those orders first.",
            409,
          );
        }
      }

      const existingRecipes = await tx.recipe.findMany({
        where:  { shopId, menuItemId: data.menuItemId },
        select: { id: true, variantId: true },
      });

      const nextKeys = new Set(
        data.recipes.map((r) => normalizeVariantId(r.variantId) ?? "__base__"),
      );
      const staleIds = existingRecipes
        .filter((r) => !nextKeys.has(r.variantId ?? "__base__"))
        .map((r) => r.id);

      if (staleIds.length > 0) {
        await tx.recipe.deleteMany({ where: { id: { in: staleIds } } });
      }

      const synced: RecipeWithRelations[] = [];
      for (const recipeInput of data.recipes) {
        const saved = await upsertRecipeInTx(tx, shopId, data.menuItemId, {
          menuItemId: data.menuItemId,
          ...recipeInput,
        });
        synced.push(saved);
      }
      return synced;
    });

    return recipes.map(mapRecipe);
  }

  // â”€â”€ Modifiers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  async getModifiers(shopId: string, query: GetModifiersQueryDTO) {
    const rows = await prisma.inventoryModifier.findMany({
      where:   { shopId, ...(query.recipeId ? { recipeId: query.recipeId } : {}) },
      orderBy: { createdAt: "desc" },
    });
    return rows.map(mapModifier);
  }

  async createModifier(shopId: string, data: CreateModifierDTO) {
    const modifier = await prisma.$transaction(async (tx) => {
      if (data.recipeId) {
        const recipe = await tx.recipe.findFirst({
          where:  { id: data.recipeId, shopId },
          select: { id: true },
        });
        if (!recipe) throw new AppError("Recipe not found", 404);
      }

      await assertInventoryItemsExist(
        tx,
        shopId,
        [data.inventoryItemId, data.oldInventoryItemId, data.newInventoryItemId].filter(
          (v): v is string => Boolean(v),
        ),
      );

      return tx.inventoryModifier.create({
        data: {
          shopId,
          recipeId:           data.recipeId           ?? null,
          name:               data.name,
          type:               data.type,
          inventoryItemId:    data.inventoryItemId    ?? null,
          oldInventoryItemId: data.oldInventoryItemId ?? null,
          newInventoryItemId: data.newInventoryItemId ?? null,
          quantityDelta:      new Prisma.Decimal(data.quantityDelta),
          priceAdjustment:    new Prisma.Decimal(data.priceAdjustment),
          isActive:           data.isActive,
        },
      });
    });
    return mapModifier(modifier);
  }

  // â”€â”€ Menu Availability â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  async getMenuAvailability(shopId: string, query: GetMenuAvailabilityQueryDTO) {
    const recipes = await prisma.recipe.findMany({
      where: {
        shopId,
        isActive: true,
        ...(query.menuItemId ? { menuItemId: query.menuItemId } : {}),
      },
      include: {
        ingredients: { orderBy: { sortOrder: "asc" } },
        modifiers:   true,
        variant:     { select: { id: true, sizeName: true } },
      },
    });

    const allItemIds = [
      ...new Set([
        ...recipes.flatMap((r) => r.ingredients.map((i) => i.inventoryItemId)),
        ...recipes.flatMap((r) =>
          r.modifiers.flatMap((m) =>
            [m.inventoryItemId, m.oldInventoryItemId, m.newInventoryItemId].filter(Boolean),
          ),
        ),
      ]),
    ] as string[];

    const inventoryItems = allItemIds.length
      ? await prisma.inventoryItem.findMany({
          where: { shopId, id: { in: allItemIds }, isActive: true },
        })
      : [];

    const inventoryById     = new Map(inventoryItems.map((i) => [i.id, toInventorySnapshot(i)]));
    const inventoryUnitById = new Map(inventoryItems.map((i) => [i.id, i.unit]));

    return recipes.map((recipe) =>
      evaluateRecipeAvailability(toRecipeInput(recipe, inventoryUnitById), inventoryById, 1),
    );
  }

  // â”€â”€ Manual deduction (explicit operator request) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  async deductOrderInventory(
    shopId:      string,
    actorUserId: string,
    data:        OrderInventoryDeductionDTO,
  ) {
    const result = await prisma.$transaction((tx) =>
      deductOrderInventoryInTx(tx, {
        shopId,
        orderId:     data.orderId,
        actorUserId,
        ...(data.performedBy !== undefined ? { performedBy: data.performedBy } : {}),
        ...(data.lines       !== undefined ? { lines:       data.lines       } : {}),
      }),
    );

    await syncInventoryAlertNotifications(shopId);
    return result;
  }
}

export default new InventoryService();

