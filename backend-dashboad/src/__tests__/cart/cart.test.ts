/**
 * CartService — unit tests
 * Covers: addItem (shop hours/paused, price, variants, modifiers, duplicate/min/max),
 * updateItem, removeItem, clearCart
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { canAcceptHybridOrders } from "../../features/billing/billing.service.js";

vi.mock("../../features/billing/billing.service.js", () => ({
  canAcceptHybridOrders: vi.fn(),
}));

// ── Mocks ─────────────────────────────────────────────────────────────────────

vi.mock("../../customer/cart/cart.repository.js", () => ({
  CartRepository: {
    findByCustomer:             vi.fn(),
    findByCustomerSimple:       vi.fn(),
    findShop:                   vi.fn(),
    findMenuItem:               vi.fn(),
    findVariant:                vi.fn(),
    findMenuItemModifierGroups: vi.fn(),
    findDeal:                   vi.fn(),
    saveCartItem:               vi.fn(),
    findCartItemById:           vi.fn(),
    updateCartItemQuantity:     vi.fn(),
    deleteCartItem:             vi.fn(),
    deleteCartItemsByShop:      vi.fn(),
    deleteCart:                 vi.fn(),
    countCartItems:             vi.fn(),
  },
}));

import { CartRepository } from "../../customer/cart/cart.repository.js";

const CUSTOMER_ID = "customer-1";
const SHOP_ID     = "shop-1";
const ITEM_ID     = "item-1";

function activeShop(settings?: Record<string, unknown>) {
  return {
    status: "active",
    isAcceptingOrders: true,
    settings: settings ?? {
      openingMinutes: 0,
      closingMinutes: 0, // 0 == 0 means open 24h in isShopOpenNow
      timezone: "Asia/Karachi",
      allowPreOrders: false,
    },
  } as any;
}

function activeItem(hasVariants = false, price = 500) {
  return {
    id: ITEM_ID,
    name: "Margherita",
    isActive: true,
    deletedAt: null,
    hasVariants,
    sellingPrice: price,
  } as any;
}

// ── addItem tests ──────────────────────────────────────────────────────────────

describe("CartService.addItem", () => {
  let CartService: typeof import("../../customer/cart/cart.service.js").default;

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod = await import("../../customer/cart/cart.service.js");
    CartService = mod.default;

    vi.mocked(canAcceptHybridOrders).mockResolvedValue(true);
    vi.mocked(CartRepository.findMenuItemModifierGroups).mockResolvedValue([]);
    vi.mocked(CartRepository.saveCartItem).mockResolvedValue({ id: "ci-1", quantity: 1 } as any);
  });

  it("blocks cart intake when a Hybrid shop has no funded period", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(canAcceptHybridOrders).mockResolvedValue(false);

    await expect(CartService.requireOrderableShop(SHOP_ID)).rejects.toMatchObject({
      code: "SHOP_BILLING_INACTIVE",
    });
  });

  it("throws 404 when shop is not found", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(null);

    await expect(
      CartService.addItem(CUSTOMER_ID, { shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1 }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("throws 404 when shop is inactive", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue({ status: "inactive", isAcceptingOrders: false, settings: null } as any);

    await expect(
      CartService.addItem(CUSTOMER_ID, { shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1 }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("throws 409 SHOP_NOT_ACCEPTING when shop paused orders", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue({
      status: "active",
      isAcceptingOrders: false,
      settings: null,
    } as any);

    await expect(
      CartService.addItem(CUSTOMER_ID, { shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1 }),
    ).rejects.toMatchObject({ statusCode: 409, code: "SHOP_NOT_ACCEPTING" });
  });

  it("throws 409 SHOP_CLOSED when shop is outside operating hours and allowPreOrders is false", async () => {
    const now = new Date();
    const curMins = ((now.getUTCHours() + 5) % 24) * 60 + now.getUTCMinutes();
    const closedStart = (curMins + 60) % 1440;
    const closedEnd = (curMins + 120) % 1440;

    vi.mocked(CartRepository.findShop).mockResolvedValue(
      activeShop({
        openingMinutes: closedStart,
        closingMinutes: closedEnd,
        timezone: "Asia/Karachi",
        allowPreOrders: false,
      }),
    );

    await expect(
      CartService.addItem(CUSTOMER_ID, { shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1 }),
    ).rejects.toMatchObject({ statusCode: 409, code: "SHOP_CLOSED" });
  });

  it("throws 404 when menu item not found", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue(null);

    await expect(
      CartService.addItem(CUSTOMER_ID, { shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1 }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("throws 409 ITEM_UNAVAILABLE when menu item is inactive or soft-deleted", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue({
      ...activeItem(),
      isActive: false,
    });

    await expect(
      CartService.addItem(CUSTOMER_ID, { shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1 }),
    ).rejects.toMatchObject({ statusCode: 409, code: "ITEM_UNAVAILABLE" });
  });

  it("throws 400 when item has variants but no variantId provided", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue(activeItem(true));

    await expect(
      CartService.addItem(CUSTOMER_ID, { shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1 }),
    ).rejects.toMatchObject({ statusCode: 400, message: expect.stringMatching(/variant/i) });
  });

  it("saves cart item with server-side price and notes", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue(activeItem(false, 800));

    await CartService.addItem(CUSTOMER_ID, {
      shopId: SHOP_ID,
      menuItemId: ITEM_ID,
      quantity: 2,
      notes: "Kam mirch",
    });

    expect(CartRepository.saveCartItem).toHaveBeenCalledWith(
      CUSTOMER_ID,
      SHOP_ID,
      expect.objectContaining({ unitPrice: 800, quantity: 2, notes: "Kam mirch" }),
    );
  });

  it("uses variant price when variantId provided", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue(activeItem(true, 500));
    vi.mocked(CartRepository.findVariant).mockResolvedValue({
      id: "v1", sizeName: "Large", isAvailable: true, sellingPrice: 900,
    } as any);

    await CartService.addItem(CUSTOMER_ID, {
      shopId: SHOP_ID, menuItemId: ITEM_ID, variantId: "v1", quantity: 1,
    });

    expect(CartRepository.saveCartItem).toHaveBeenCalledWith(
      CUSTOMER_ID,
      SHOP_ID,
      expect.objectContaining({ unitPrice: 900, sizeName: "Large" }),
    );
  });

  it("throws 409 VARIANT_UNAVAILABLE when variant is unavailable", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue(activeItem(true));
    vi.mocked(CartRepository.findVariant).mockResolvedValue({
      id: "v1", sizeName: "Large", isAvailable: false, sellingPrice: 900,
    } as any);

    await expect(
      CartService.addItem(CUSTOMER_ID, {
        shopId: SHOP_ID, menuItemId: ITEM_ID, variantId: "v1", quantity: 1,
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: "VARIANT_UNAVAILABLE" });
  });

  it("adds modifier price adjustment to unit price", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue(activeItem(false, 600));
    vi.mocked(CartRepository.findMenuItemModifierGroups).mockResolvedValue([
      {
        id: "grp-1", name: "Toppings", isRequired: false, minSelect: 0, maxSelect: 3,
        options: [
          { id: "opt-1", name: "Extra Cheese", isAvailable: true, priceAdjustment: 100 },
        ],
      },
    ] as any);

    await CartService.addItem(CUSTOMER_ID, {
      shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1,
      selectedModifiers: [{ groupId: "grp-1", optionId: "opt-1" }],
    });

    expect(CartRepository.saveCartItem).toHaveBeenCalledWith(
      CUSTOMER_ID,
      SHOP_ID,
      expect.objectContaining({ unitPrice: 700 }),
    );
  });

  it("throws 400 when duplicate modifier option is submitted", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue(activeItem(false, 600));
    vi.mocked(CartRepository.findMenuItemModifierGroups).mockResolvedValue([
      {
        id: "grp-1", name: "Toppings", isRequired: false, minSelect: 0, maxSelect: 3,
        options: [
          { id: "opt-1", name: "Extra Cheese", isAvailable: true, priceAdjustment: 100 },
        ],
      },
    ] as any);

    await expect(
      CartService.addItem(CUSTOMER_ID, {
        shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1,
        selectedModifiers: [
          { groupId: "grp-1", optionId: "opt-1" },
          { groupId: "grp-1", optionId: "opt-1" },
        ],
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("throws 400 when maxSelect is exceeded", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue(activeItem(false, 600));
    vi.mocked(CartRepository.findMenuItemModifierGroups).mockResolvedValue([
      {
        id: "grp-1", name: "Toppings", isRequired: false, minSelect: 0, maxSelect: 1,
        options: [
          { id: "opt-1", name: "Cheese", isAvailable: true, priceAdjustment: 100 },
          { id: "opt-2", name: "Olives", isAvailable: true, priceAdjustment: 60 },
        ],
      },
    ] as any);

    await expect(
      CartService.addItem(CUSTOMER_ID, {
        shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1,
        selectedModifiers: [
          { groupId: "grp-1", optionId: "opt-1" },
          { groupId: "grp-1", optionId: "opt-2" },
        ],
      }),
    ).rejects.toMatchObject({ statusCode: 400, message: expect.stringMatching(/at most 1/i) });
  });

  it("throws 409 when modifier option is unavailable", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue(activeItem(false, 600));
    vi.mocked(CartRepository.findMenuItemModifierGroups).mockResolvedValue([
      {
        id: "grp-1", name: "Toppings", isRequired: false, minSelect: 0, maxSelect: 2,
        options: [
          { id: "opt-1", name: "Mushroom", isAvailable: false, priceAdjustment: 120 },
        ],
      },
    ] as any);

    await expect(
      CartService.addItem(CUSTOMER_ID, {
        shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1,
        selectedModifiers: [{ groupId: "grp-1", optionId: "opt-1" }],
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("throws 400 when required modifier group has no selection", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue(activeItem());
    vi.mocked(CartRepository.findMenuItemModifierGroups).mockResolvedValue([
      {
        id: "grp-1", name: "Size", isRequired: true, minSelect: 1, maxSelect: 1,
        options: [{ id: "opt-1", name: "Small", isAvailable: true, priceAdjustment: 0 }],
      },
    ] as any);

    await expect(
      CartService.addItem(CUSTOMER_ID, {
        shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1,
        selectedModifiers: [],
      }),
    ).rejects.toMatchObject({ statusCode: 400, message: expect.stringMatching(/Size/i) });
  });
});

// ── updateItem tests ──────────────────────────────────────────────────────────

describe("CartService.updateItem", () => {
  let CartService: typeof import("../../customer/cart/cart.service.js").default;

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod = await import("../../customer/cart/cart.service.js");
    CartService = mod.default;
  });

  it("throws 404 when cart does not exist", async () => {
    vi.mocked(CartRepository.findByCustomerSimple).mockResolvedValue(null);

    await expect(CartService.updateItem(CUSTOMER_ID, "ci-1", 2))
      .rejects.toMatchObject({ statusCode: 404 });
  });

  it("throws 404 when cart item not in customer's cart", async () => {
    vi.mocked(CartRepository.findByCustomerSimple).mockResolvedValue({ id: "cart-1", shopId: SHOP_ID } as any);
    vi.mocked(CartRepository.findCartItemById).mockResolvedValue(null);

    await expect(CartService.updateItem(CUSTOMER_ID, "ci-1", 2))
      .rejects.toMatchObject({ statusCode: 404 });
  });

  it("updates quantity when > 0", async () => {
    vi.mocked(CartRepository.findByCustomerSimple).mockResolvedValue({ id: "cart-1", shopId: SHOP_ID } as any);
    vi.mocked(CartRepository.findCartItemById).mockResolvedValue({ id: "ci-1" } as any);
    vi.mocked(CartRepository.updateCartItemQuantity).mockResolvedValue({ id: "ci-1", quantity: 3 } as any);

    const result = await CartService.updateItem(CUSTOMER_ID, "ci-1", 3);
    expect(result).toMatchObject({ quantity: 3 });
  });

  it("deletes item when quantity is 0", async () => {
    vi.mocked(CartRepository.findByCustomerSimple).mockResolvedValue({ id: "cart-1", shopId: SHOP_ID } as any);
    vi.mocked(CartRepository.findCartItemById).mockResolvedValue({ id: "ci-1" } as any);
    vi.mocked(CartRepository.countCartItems).mockResolvedValue(1);

    const result = await CartService.updateItem(CUSTOMER_ID, "ci-1", 0);
    expect(CartRepository.deleteCartItem).toHaveBeenCalledWith("ci-1");
    expect(result).toBeNull();
  });

  it("deletes entire cart when last item is removed", async () => {
    vi.mocked(CartRepository.findByCustomerSimple).mockResolvedValue({ id: "cart-1", shopId: SHOP_ID } as any);
    vi.mocked(CartRepository.findCartItemById).mockResolvedValue({ id: "ci-1" } as any);
    vi.mocked(CartRepository.countCartItems).mockResolvedValue(0);

    await CartService.updateItem(CUSTOMER_ID, "ci-1", 0);
    expect(CartRepository.deleteCart).toHaveBeenCalledWith("cart-1");
  });
});

// ── removeItem tests ──────────────────────────────────────────────────────────

describe("CartService.removeItem", () => {
  let CartService: typeof import("../../customer/cart/cart.service.js").default;

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod = await import("../../customer/cart/cart.service.js");
    CartService = mod.default;
  });

  it("throws 404 when cart does not exist", async () => {
    vi.mocked(CartRepository.findByCustomerSimple).mockResolvedValue(null);

    await expect(CartService.removeItem(CUSTOMER_ID, "ci-1"))
      .rejects.toMatchObject({ statusCode: 404 });
  });

  it("throws 404 when item not found in cart", async () => {
    vi.mocked(CartRepository.findByCustomerSimple).mockResolvedValue({ id: "cart-1" } as any);
    vi.mocked(CartRepository.deleteCartItemsByShop).mockResolvedValue({ count: 0 });

    await expect(CartService.removeItem(CUSTOMER_ID, "ci-1"))
      .rejects.toMatchObject({ statusCode: 404 });
  });

  it("removes item and cleans up empty cart", async () => {
    vi.mocked(CartRepository.findByCustomerSimple).mockResolvedValue({ id: "cart-1" } as any);
    vi.mocked(CartRepository.deleteCartItemsByShop).mockResolvedValue({ count: 1 });
    vi.mocked(CartRepository.countCartItems).mockResolvedValue(0);

    const result = await CartService.removeItem(CUSTOMER_ID, "ci-1");
    expect(result).toBe(true);
    expect(CartRepository.deleteCart).toHaveBeenCalledWith("cart-1");
  });
});

// ── clearCart tests ───────────────────────────────────────────────────────────

describe("CartService.clearCart", () => {
  let CartService: typeof import("../../customer/cart/cart.service.js").default;

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod = await import("../../customer/cart/cart.service.js");
    CartService = mod.default;
  });

  it("returns true silently when no cart exists", async () => {
    vi.mocked(CartRepository.findByCustomerSimple).mockResolvedValue(null);
    const result = await CartService.clearCart(CUSTOMER_ID);
    expect(result).toBe(true);
    expect(CartRepository.deleteCart).not.toHaveBeenCalled();
  });

  it("deletes cart when it exists", async () => {
    vi.mocked(CartRepository.findByCustomerSimple).mockResolvedValue({ id: "cart-1" } as any);
    const result = await CartService.clearCart(CUSTOMER_ID);
    expect(result).toBe(true);
    expect(CartRepository.deleteCart).toHaveBeenCalledWith("cart-1");
  });
});
