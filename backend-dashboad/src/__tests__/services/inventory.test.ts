// Inventory management system — deep tests
// Covers: parseSelectedModifiers, reserveOrderInventoryInTx,
//         releaseReservedInventoryInTx, consumeReservedInventoryInTx

import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mock heavy dependencies before any import ────────────────────────────────

vi.mock("../../config/prisma.js", () => ({ prisma: {} }));

// recipeEngine is pure but we mock it to control demand output in lifecycle tests
vi.mock("../../utils/recipeEngine.js", () => ({
  evaluateRecipeAvailability: vi.fn(),
  resolveRecipeDemand: vi.fn().mockReturnValue([
    { inventoryItemId: "inv-item-1", quantity: 0.5 },
  ]),
}));

import {
  parseSelectedModifiers,
  reserveOrderInventoryInTx,
  releaseReservedInventoryInTx,
  consumeReservedInventoryInTx,
} from "../../features/inventory/inventory.service.js";
import { resolveRecipeDemand } from "../../utils/recipeEngine.js";

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Builds a minimal Prisma transaction mock for inventory lifecycle functions */
function makeTx() {
  return {
    $executeRaw: vi.fn().mockResolvedValue(0),
    inventoryMovement: {
      count:      vi.fn().mockResolvedValue(0),
      findMany:   vi.fn().mockResolvedValue([]),
      create:     vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({}),
    },
    inventoryItem: {
      findMany: vi.fn().mockResolvedValue([]),
      update:   vi.fn().mockResolvedValue({}),
      count:    vi.fn().mockResolvedValue(0),
    },
    recipe: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    order: {
      findFirst: vi.fn().mockResolvedValue(null),
    },
    orderItem: {
      findMany: vi.fn().mockResolvedValue([]),
    },
  };
}

const SHOP_ID  = "shop-aaa";
const ORDER_ID = "order-bbb";
const ACTOR_ID = "user-ccc";
const ITEM_ID  = "inv-item-1";

// ─────────────────────────────────────────────────────────────────────────────
// parseSelectedModifiers — pure function
// ─────────────────────────────────────────────────────────────────────────────

describe("parseSelectedModifiers", () => {
  it("returns [] for null", () => {
    expect(parseSelectedModifiers(null)).toEqual([]);
  });

  it("returns [] for undefined", () => {
    expect(parseSelectedModifiers(undefined)).toEqual([]);
  });

  it("returns [] for a plain string (non-array)", () => {
    expect(parseSelectedModifiers("mod-1")).toEqual([]);
  });

  it("returns [] for an empty array", () => {
    expect(parseSelectedModifiers([])).toEqual([]);
  });

  it("returns [] when entry has no modifierId", () => {
    expect(parseSelectedModifiers([{ qty: 2 }])).toEqual([]);
  });

  it("returns [] when modifierId is an empty string", () => {
    expect(parseSelectedModifiers([{ modifierId: "" }])).toEqual([]);
  });

  it("returns entry with modifierId only when quantity absent", () => {
    const result = parseSelectedModifiers([{ modifierId: "mod-xyz" }]);
    expect(result).toEqual([{ modifierId: "mod-xyz" }]);
    expect(result[0]).not.toHaveProperty("quantity");
  });

  it("includes quantity when provided as a number", () => {
    const result = parseSelectedModifiers([{ modifierId: "mod-xyz", quantity: 2 }]);
    expect(result).toEqual([{ modifierId: "mod-xyz", quantity: 2 }]);
  });

  it("skips entries with non-number quantity", () => {
    const result = parseSelectedModifiers([{ modifierId: "mod-xyz", quantity: "2" }]);
    expect(result).toEqual([{ modifierId: "mod-xyz" }]);
    expect(result[0]).not.toHaveProperty("quantity");
  });

  it("skips null/array entries, keeps valid ones", () => {
    const result = parseSelectedModifiers([
      null,
      [],
      { modifierId: "mod-1" },
      { modifierId: "mod-2", quantity: 3 },
    ]);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ modifierId: "mod-1" });
    expect(result[1]).toEqual({ modifierId: "mod-2", quantity: 3 });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// reserveOrderInventoryInTx
// ─────────────────────────────────────────────────────────────────────────────

describe("reserveOrderInventoryInTx", () => {
  let tx: ReturnType<typeof makeTx>;

  beforeEach(() => {
    tx = makeTx();
    vi.mocked(resolveRecipeDemand).mockReturnValue([
      { inventoryItemId: ITEM_ID, quantity: 0.5 },
    ] as any);
  });

  it("is idempotent: returns {reserved: true} when reservation already exists", async () => {
    tx.inventoryMovement.count.mockResolvedValue(1); // already reserved

    const result = await reserveOrderInventoryInTx(tx as any, {
      shopId:      SHOP_ID,
      orderId:     ORDER_ID,
      actorUserId: ACTOR_ID,
      orderItems:  [{ menuItemId: "menu-1", variantId: null, quantity: 2 }],
    });

    expect(result).toEqual({ reserved: true, errors: [] });
    expect(tx.inventoryItem.update).not.toHaveBeenCalled();
  });

  it("skips reservation when no recipes exist for the order items", async () => {
    tx.inventoryMovement.count.mockResolvedValue(0);
    tx.recipe.findMany.mockResolvedValue([]); // no recipes

    const result = await reserveOrderInventoryInTx(tx as any, {
      shopId:      SHOP_ID,
      orderId:     ORDER_ID,
      actorUserId: ACTOR_ID,
      orderItems:  [{ menuItemId: "menu-1", variantId: null, quantity: 1 }],
    });

    expect(result).toEqual({ reserved: true, errors: [] });
    expect(tx.inventoryItem.update).not.toHaveBeenCalled();
    expect(tx.inventoryMovement.create).not.toHaveBeenCalled();
  });

  it("increments reservedStock and creates movement when recipe + stock exist", async () => {
    tx.inventoryMovement.count.mockResolvedValue(0);

    const mockRecipe = {
      id:          "recipe-1",
      shopId:      SHOP_ID,
      menuItemId:  "menu-1",
      variantId:   null,
      isActive:    true,
      yieldQuantity: 1,
      ingredients: [{ inventoryItemId: ITEM_ID, quantity: 0.5, unit: "kg", wastageFactor: 1.0, isCritical: true, sortOrder: 0 }],
      modifiers:   [],
      variant:     null,
    };
    tx.recipe.findMany.mockResolvedValue([mockRecipe]);

    const mockItem = { id: ITEM_ID, name: "Flour", unit: "kg", currentStock: { toNumber: () => 10 }, reservedStock: { toNumber: () => 0 }, costPerUnit: { toNumber: () => 200 } };
    // First findMany: get inventory items for snapshot
    // Second findMany: locked re-fetch after FOR UPDATE
    tx.inventoryItem.findMany
      .mockResolvedValueOnce([mockItem])
      .mockResolvedValueOnce([{ id: ITEM_ID, name: "Flour", unit: "kg", currentStock: { toNumber: () => 10 }, reservedStock: { toNumber: () => 0 } }]);

    const result = await reserveOrderInventoryInTx(tx as any, {
      shopId:      SHOP_ID,
      orderId:     ORDER_ID,
      actorUserId: ACTOR_ID,
      orderItems:  [{ menuItemId: "menu-1", variantId: null, quantity: 1 }],
    });

    expect(result.reserved).toBe(true);
    expect(tx.inventoryItem.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: ITEM_ID },
        data:  { reservedStock: { increment: expect.anything() } },
      }),
    );
    expect(tx.inventoryMovement.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          shopId:        SHOP_ID,
          itemId:        ITEM_ID,
          type:          "reservation",
          referenceId:   ORDER_ID,
          referenceType: "order",
          createdById:   ACTOR_ID,
        }),
      }),
    );
  });

  it("still writes reservation even when soft availability check warns (low stock)", async () => {
    tx.inventoryMovement.count.mockResolvedValue(0);

    const mockRecipe = {
      id: "recipe-1", shopId: SHOP_ID, menuItemId: "menu-1", variantId: null,
      isActive: true, yieldQuantity: 1,
      ingredients: [{ inventoryItemId: ITEM_ID, quantity: 5, unit: "kg", wastageFactor: 1.0, isCritical: true, sortOrder: 0 }],
      modifiers: [], variant: null,
    };
    tx.recipe.findMany.mockResolvedValue([mockRecipe]);

    // Stock = 1, need = 5 → soft warning but NOT blocked
    const mockItem = { id: ITEM_ID, name: "Flour", unit: "kg", currentStock: { toNumber: () => 1 }, reservedStock: { toNumber: () => 0 }, costPerUnit: { toNumber: () => 200 } };
    tx.inventoryItem.findMany
      .mockResolvedValueOnce([mockItem])
      .mockResolvedValueOnce([{ id: ITEM_ID, name: "Flour", unit: "kg", currentStock: { toNumber: () => 1 }, reservedStock: { toNumber: () => 0 } }]);

    const result = await reserveOrderInventoryInTx(tx as any, {
      shopId:      SHOP_ID,
      orderId:     ORDER_ID,
      actorUserId: ACTOR_ID,
      orderItems:  [{ menuItemId: "menu-1", variantId: null, quantity: 1 }],
    });

    // reservation is soft — low stock is a warning, NOT a block
    expect(result.reserved).toBe(true);
    // Despite the warning, still writes the reservation
    expect(tx.inventoryItem.update).toHaveBeenCalled();
    expect(tx.inventoryMovement.create).toHaveBeenCalled();
  });

  it("returns errors (not reserved) when resolveRecipeDemand throws", async () => {
    tx.inventoryMovement.count.mockResolvedValue(0);

    const mockRecipe = {
      id: "recipe-1", shopId: SHOP_ID, menuItemId: "menu-1", variantId: null,
      isActive: true, yieldQuantity: 1,
      ingredients: [], modifiers: [], variant: null,
    };
    tx.recipe.findMany.mockResolvedValue([mockRecipe]);
    tx.inventoryItem.findMany.mockResolvedValue([]);

    vi.mocked(resolveRecipeDemand).mockImplementation(() => {
      throw new Error("Unit conversion failed");
    });

    const result = await reserveOrderInventoryInTx(tx as any, {
      shopId:      SHOP_ID,
      orderId:     ORDER_ID,
      actorUserId: ACTOR_ID,
      orderItems:  [{ menuItemId: "menu-1", variantId: null, quantity: 1 }],
    });

    expect(result.reserved).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toMatch(/Unit conversion failed/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// releaseReservedInventoryInTx
// ─────────────────────────────────────────────────────────────────────────────

describe("releaseReservedInventoryInTx", () => {
  let tx: ReturnType<typeof makeTx>;

  beforeEach(() => {
    tx = makeTx();
  });

  it("is idempotent: returns early if release movement already exists", async () => {
    tx.inventoryMovement.count.mockResolvedValue(1); // already released

    await releaseReservedInventoryInTx(tx as any, {
      shopId:      SHOP_ID,
      orderId:     ORDER_ID,
      actorUserId: ACTOR_ID,
    });

    expect(tx.inventoryMovement.findMany).not.toHaveBeenCalled();
    expect(tx.inventoryItem.update).not.toHaveBeenCalled();
  });

  it("returns early when no reservation movements exist (nothing to release)", async () => {
    tx.inventoryMovement.count.mockResolvedValue(0);
    tx.inventoryMovement.findMany.mockResolvedValue([]); // no reservations

    await releaseReservedInventoryInTx(tx as any, {
      shopId:      SHOP_ID,
      orderId:     ORDER_ID,
      actorUserId: ACTOR_ID,
    });

    expect(tx.inventoryItem.update).not.toHaveBeenCalled();
    expect(tx.inventoryMovement.create).not.toHaveBeenCalled();
  });

  it("decrements reservedStock and creates release movement", async () => {
    tx.inventoryMovement.count.mockResolvedValue(0);
    tx.inventoryMovement.findMany.mockResolvedValue([
      { itemId: ITEM_ID, quantity: 0.5 },
    ]);

    await releaseReservedInventoryInTx(tx as any, {
      shopId:      SHOP_ID,
      orderId:     ORDER_ID,
      actorUserId: ACTOR_ID,
    });

    expect(tx.inventoryItem.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: ITEM_ID },
        data:  { reservedStock: { decrement: expect.anything() } },
      }),
    );
    expect(tx.inventoryMovement.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          shopId:        SHOP_ID,
          itemId:        ITEM_ID,
          type:          "reservation_release",
          referenceId:   ORDER_ID,
          referenceType: "order",
          createdById:   ACTOR_ID,
        }),
      }),
    );
  });

  it("aggregates multiple reservation rows for the same item", async () => {
    tx.inventoryMovement.count.mockResolvedValue(0);
    // Two reservation rows for the same item (e.g., from two order lines)
    tx.inventoryMovement.findMany.mockResolvedValue([
      { itemId: ITEM_ID, quantity: 0.5 },
      { itemId: ITEM_ID, quantity: 0.3 },
    ]);

    await releaseReservedInventoryInTx(tx as any, {
      shopId:      SHOP_ID,
      orderId:     ORDER_ID,
      actorUserId: ACTOR_ID,
    });

    // Only ONE update per unique item (quantities are aggregated)
    expect(tx.inventoryItem.update).toHaveBeenCalledTimes(1);
    expect(tx.inventoryMovement.create).toHaveBeenCalledTimes(1);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// consumeReservedInventoryInTx
// ─────────────────────────────────────────────────────────────────────────────

describe("consumeReservedInventoryInTx", () => {
  let tx: ReturnType<typeof makeTx>;

  beforeEach(() => {
    tx = makeTx();
  });

  it("is idempotent: returns alreadyProcessed=true when consumption exists", async () => {
    // First count call: consumption check → already consumed
    tx.inventoryMovement.count.mockResolvedValue(1);

    const result = await consumeReservedInventoryInTx(tx as any, {
      shopId:      SHOP_ID,
      orderId:     ORDER_ID,
      actorUserId: ACTOR_ID,
    });

    expect(result.applied).toBe(false);
    expect(result.alreadyProcessed).toBe(true);
    expect(result.movementCount).toBe(0);
    expect(tx.inventoryItem.update).not.toHaveBeenCalled();
  });

  it("decrements currentStock and reservedStock using reservation movements", async () => {
    // count=0: not yet consumed
    tx.inventoryMovement.count.mockResolvedValue(0);
    // findMany: existing reservation movements
    tx.inventoryMovement.findMany.mockResolvedValue([
      { itemId: ITEM_ID, quantity: 0.5 },
    ]);
    // locked item re-fetch after FOR UPDATE
    tx.inventoryItem.findMany.mockResolvedValue([
      { id: ITEM_ID, name: "Flour", unit: "kg", currentStock: { toNumber: () => 5 }, reservedStock: { toNumber: () => 0.5 } },
    ]);

    const result = await consumeReservedInventoryInTx(tx as any, {
      shopId:      SHOP_ID,
      orderId:     ORDER_ID,
      actorUserId: ACTOR_ID,
    });

    expect(result.applied).toBe(true);
    expect(result.alreadyProcessed).toBe(false);
    expect(result.movementCount).toBe(1);
    expect(tx.inventoryItem.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: ITEM_ID },
        data:  {
          currentStock:  { decrement: expect.anything() },
          reservedStock: { decrement: expect.anything() },
        },
      }),
    );
    expect(tx.inventoryMovement.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type:          "consumption",
          itemId:        ITEM_ID,
          shopId:        SHOP_ID,
          referenceId:   ORDER_ID,
          referenceType: "order",
          createdById:   ACTOR_ID,
        }),
      }),
    );
  });

  it("returns errors (not applied) when currentStock is insufficient", async () => {
    tx.inventoryMovement.count.mockResolvedValue(0);
    tx.inventoryMovement.findMany.mockResolvedValue([
      { itemId: ITEM_ID, quantity: 10 }, // need 10
    ]);
    // currentStock = 3 < needed 10
    tx.inventoryItem.findMany.mockResolvedValue([
      { id: ITEM_ID, name: "Flour", unit: "kg", currentStock: { toNumber: () => 3 }, reservedStock: { toNumber: () => 0 } },
    ]);

    const result = await consumeReservedInventoryInTx(tx as any, {
      shopId:      SHOP_ID,
      orderId:     ORDER_ID,
      actorUserId: ACTOR_ID,
    });

    expect(result.applied).toBe(false);
    expect(result.alreadyProcessed).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]).toMatch(/Insufficient stock/);
    // Must NOT write any updates when stock is insufficient
    expect(tx.inventoryItem.update).not.toHaveBeenCalled();
  });
});
