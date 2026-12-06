import { describe, it, expect, vi, beforeEach } from "vitest";

const txMocks = vi.hoisted(() => ({
  $executeRaw: vi.fn(),
  cart: {
    findUnique: vi.fn(),
    delete: vi.fn(),
    upsert: vi.fn(),
  },
  cartItem: {
    findMany: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock("../../config/prisma.js", () => ({
  prisma: {
    $transaction: vi.fn((cb: (tx: typeof txMocks) => unknown) => cb(txMocks)),
  },
}));

import { CartRepository } from "../../customer/cart/cart.repository.js";

describe("CartRepository.saveCartItem — merge matching modifiers + notes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    txMocks.cart.findUnique.mockResolvedValue({ id: "cart-1", shopId: "shop-1" });
    txMocks.cart.upsert.mockResolvedValue({ id: "cart-1", shopId: "shop-1" });
    txMocks.cartItem.update.mockImplementation(({ data }: { data: { quantity: { increment: number } } }) =>
      Promise.resolve({ id: "line-1", quantity: 2 + data.quantity.increment }),
    );
    txMocks.cartItem.create.mockImplementation(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ id: "line-2", ...data }),
    );
  });

  it("merges quantities when modifiers (in any order) and normalized notes match", async () => {
    txMocks.cartItem.findMany.mockResolvedValue([
      {
        id: "line-1",
        quantity: 2,
        notes: "Kam mirch",
        selectedModifiers: [
          { groupId: "g2", optionId: "o2", groupName: "Sauce", optionName: "Garlic", priceAdjustment: 50 },
          { groupId: "g1", optionId: "o1", groupName: "Crust", optionName: "Stuffed", priceAdjustment: 150 },
        ],
        dealSnapshot: null,
      },
    ]);

    const res = await CartRepository.saveCartItem("cust-1", "shop-1", {
      menuItemId: "item-1",
      variantId: "var-1",
      name: "Tikka Pizza (Large)",
      sizeName: "Large",
      unitPrice: 1200,
      quantity: 1,
      notes: "  Kam mirch  ",
      selectedModifiers: [
        { groupId: "g1", optionId: "o1", groupName: "Crust", optionName: "Stuffed", priceAdjustment: 150 },
        { groupId: "g2", optionId: "o2", groupName: "Sauce", optionName: "Garlic", priceAdjustment: 50 },
      ],
    });

    expect(txMocks.cartItem.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "line-1" },
        data: expect.objectContaining({ quantity: { increment: 1 }, notes: "Kam mirch" }),
      }),
    );
    expect(txMocks.cartItem.create).not.toHaveBeenCalled();
    expect(res.quantity).toBe(3);
  });

  it("creates a separate cart line when notes or modifiers differ", async () => {
    txMocks.cartItem.findMany.mockResolvedValue([
      {
        id: "line-1",
        quantity: 1,
        notes: "Kam mirch",
        selectedModifiers: [
          { groupId: "g1", optionId: "o1", groupName: "Crust", optionName: "Stuffed", priceAdjustment: 150 },
        ],
        dealSnapshot: null,
      },
    ]);

    await CartRepository.saveCartItem("cust-1", "shop-1", {
      menuItemId: "item-1",
      variantId: "var-1",
      name: "Tikka Pizza (Large)",
      sizeName: "Large",
      unitPrice: 1200,
      quantity: 1,
      notes: "Pyaz nahi",
      selectedModifiers: [
        { groupId: "g1", optionId: "o1", groupName: "Crust", optionName: "Stuffed", priceAdjustment: 150 },
      ],
    });

    expect(txMocks.cartItem.update).not.toHaveBeenCalled();
    expect(txMocks.cartItem.create).toHaveBeenCalledTimes(1);
  });

  it("clears previous shop cart when adding from a different shop", async () => {
    txMocks.cart.findUnique.mockResolvedValue({ id: "old-cart", shopId: "other-shop" });
    txMocks.cartItem.findMany.mockResolvedValue([]);

    await CartRepository.saveCartItem("cust-1", "shop-1", {
      menuItemId: "item-1",
      name: "Tikka Pizza",
      unitPrice: 1000,
      quantity: 1,
      selectedModifiers: [],
    });

    expect(txMocks.cart.delete).toHaveBeenCalledWith({ where: { id: "old-cart" } });
    expect(txMocks.cartItem.create).toHaveBeenCalledTimes(1);
  });
});
