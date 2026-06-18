/**
 * CartService — unit tests
 * Covers: addItem (price, shop-switch, variants, modifiers), updateItem, removeItem, clearCart
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mocks ─────────────────────────────────────────────────────────────────────

vi.mock("../../customer/cart/cart.repository.js", () => ({
  CartRepository: {
    findByCustomer:             vi.fn(),
    findByCustomerSimple:       vi.fn(),
    findShop:                   vi.fn(),
    findMenuItem:               vi.fn(),
    findVariant:                vi.fn(),
    findMenuItemModifierGroups: vi.fn(),
    upsertCart:                 vi.fn(),
    findCartItem:               vi.fn(),
    findCartItemById:           vi.fn(),
    createCartItem:             vi.fn(),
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

function activeShop()  { return { status: "active", isAcceptingOrders: true }; }
function activeItem(hasVariants = false, price = 500) {
  return { id: ITEM_ID, name: "Margherita", isActive: true, hasVariants, sellingPrice: price };
}

// ── addItem tests ──────────────────────────────────────────────────────────────

describe("CartService.addItem", () => {
  let CartService: typeof import("../../customer/cart/cart.service.js").default;

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod  = await import("../../customer/cart/cart.service.js");
    CartService = mod.default;

    vi.mocked(CartRepository.findMenuItemModifierGroups).mockResolvedValue([]);
    vi.mocked(CartRepository.findByCustomerSimple).mockResolvedValue(null);
    vi.mocked(CartRepository.upsertCart).mockResolvedValue({ id: "cart-1", shopId: SHOP_ID } as any);
    vi.mocked(CartRepository.findCartItem).mockResolvedValue(null);
  });

  it("throws 404 when shop is not found", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(null);

    await expect(
      CartService.addItem(CUSTOMER_ID, { shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1 }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("throws 404 when shop is inactive", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue({ status: "inactive", isAcceptingOrders: false });

    await expect(
      CartService.addItem(CUSTOMER_ID, { shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1 }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("throws 404 when menu item not found", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue(null);

    await expect(
      CartService.addItem(CUSTOMER_ID, { shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1 }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("throws 409 when menu item is not active", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue({
      ...activeItem(), isActive: false,
    });

    await expect(
      CartService.addItem(CUSTOMER_ID, { shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1 }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("throws 400 when item has variants but no variantId provided", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue(activeItem(true));

    await expect(
      CartService.addItem(CUSTOMER_ID, { shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1 }),
    ).rejects.toMatchObject({ statusCode: 400, message: expect.stringMatching(/variant/i) });
  });

  it("creates cart item with server-side price (client price ignored)", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue(activeItem(false, 800));
    vi.mocked(CartRepository.createCartItem).mockResolvedValue({ id: "ci-1" } as any);

    await CartService.addItem(CUSTOMER_ID, { shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 2 });

    expect(CartRepository.createCartItem).toHaveBeenCalledWith(
      expect.objectContaining({ unitPrice: 800, quantity: 2 }),
    );
  });

  it("merges quantity when same item already in cart (no modifiers)", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue(activeItem());
    vi.mocked(CartRepository.findCartItem).mockResolvedValue({ id: "ci-existing", quantity: 2 } as any);
    vi.mocked(CartRepository.updateCartItemQuantity).mockResolvedValue({ id: "ci-existing", quantity: 3 } as any);

    await CartService.addItem(CUSTOMER_ID, { shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1 });

    expect(CartRepository.updateCartItemQuantity).toHaveBeenCalledWith("ci-existing", 3);
    expect(CartRepository.createCartItem).not.toHaveBeenCalled();
  });

  it("clears previous shop cart when customer switches shops", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue(activeItem());
    vi.mocked(CartRepository.findByCustomerSimple).mockResolvedValue({
      id: "old-cart", shopId: "old-shop",
    } as any);
    vi.mocked(CartRepository.createCartItem).mockResolvedValue({ id: "ci-1" } as any);

    await CartService.addItem(CUSTOMER_ID, { shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1 });

    expect(CartRepository.deleteCart).toHaveBeenCalledWith("old-cart");
  });

  it("uses variant price when variantId provided", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue(activeItem(true, 500));
    vi.mocked(CartRepository.findVariant).mockResolvedValue({
      id: "v1", sizeName: "Large", isAvailable: true, sellingPrice: 900,
    });
    vi.mocked(CartRepository.createCartItem).mockResolvedValue({ id: "ci-1" } as any);

    await CartService.addItem(CUSTOMER_ID, {
      shopId: SHOP_ID, menuItemId: ITEM_ID, variantId: "v1", quantity: 1,
    });

    expect(CartRepository.createCartItem).toHaveBeenCalledWith(
      expect.objectContaining({ unitPrice: 900, sizeName: "Large" }),
    );
  });

  it("throws 409 when variant is unavailable", async () => {
    vi.mocked(CartRepository.findShop).mockResolvedValue(activeShop());
    vi.mocked(CartRepository.findMenuItem).mockResolvedValue(activeItem(true));
    vi.mocked(CartRepository.findVariant).mockResolvedValue({
      id: "v1", sizeName: "Large", isAvailable: false, sellingPrice: 900,
    });

    await expect(
      CartService.addItem(CUSTOMER_ID, {
        shopId: SHOP_ID, menuItemId: ITEM_ID, variantId: "v1", quantity: 1,
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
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
    vi.mocked(CartRepository.createCartItem).mockResolvedValue({ id: "ci-1" } as any);

    await CartService.addItem(CUSTOMER_ID, {
      shopId: SHOP_ID, menuItemId: ITEM_ID, quantity: 1,
      selectedModifiers: [{ groupId: "grp-1", optionId: "opt-1" }],
    });

    // 600 base + 100 topping = 700
    expect(CartRepository.createCartItem).toHaveBeenCalledWith(
      expect.objectContaining({ unitPrice: 700 }),
    );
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
        selectedModifiers: [], // required group not selected
      }),
    ).rejects.toMatchObject({ statusCode: 400, message: expect.stringMatching(/Size/i) });
  });
});

// ── updateItem tests ──────────────────────────────────────────────────────────

describe("CartService.updateItem", () => {
  let CartService: typeof import("../../customer/cart/cart.service.js").default;

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod  = await import("../../customer/cart/cart.service.js");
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
    vi.mocked(CartRepository.countCartItems).mockResolvedValue(0); // cart now empty

    await CartService.updateItem(CUSTOMER_ID, "ci-1", 0);
    expect(CartRepository.deleteCart).toHaveBeenCalledWith("cart-1");
  });
});

// ── removeItem tests ──────────────────────────────────────────────────────────

describe("CartService.removeItem", () => {
  let CartService: typeof import("../../customer/cart/cart.service.js").default;

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod  = await import("../../customer/cart/cart.service.js");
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
    const mod  = await import("../../customer/cart/cart.service.js");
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
