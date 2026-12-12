import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "../../utils/AppError.js";

const mock = vi.hoisted(() => ({
  findOrderById: vi.fn(), findAddress: vi.fn(), requireOrderableShop: vi.fn(),
  prepareCartItem: vi.fn(), createReorderCart: vi.fn(), findDeals: vi.fn(),
}));
vi.mock("../../config/prisma.js", () => ({ prisma: { deal: { findMany: mock.findDeals } } }));
vi.mock("../../customer/orders/orders.repository.js", () => ({ CustomerOrdersRepository: mock }));
vi.mock("../../customer/cart/cart.repository.js", () => ({ CartRepository: mock }));
vi.mock("../../customer/cart/cart.service.js", () => ({ default: mock }));
import { reorder } from "../../customer/orders/reorder.service.js";

const pizza = { menuItemId: "pizza", variantId: "large", name: "Pizza (Large)", quantity: 2, notes: "Extra crispy", selectedModifiers: [{ modifierId: "cheese", quantity: 1 }] };
const input = { fulfillment: "delivery", addressId: "new-address" } as const;

describe("customer reorder", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mock.findOrderById.mockResolvedValue({ shopId: "shop", status: "delivered", addressId: "old-address", items: [pizza] });
    mock.requireOrderableShop.mockResolvedValue({ settings: { latitude: 31.45, longitude: 72.96, serviceRadiusKm: 8 } });
    mock.findAddress.mockResolvedValue({ latitude: 31.45, longitude: 72.96 });
    mock.findDeals.mockResolvedValue([]);
    mock.prepareCartItem.mockResolvedValue({ ...pizza, sizeName: "Large", unitPrice: 1200, selectedModifiers: [{ groupId: "toppings", optionId: "cheese", priceAdjustment: 150 }] });
  });

  it("verifies the currently selected address and saves today's price and options", async () => {
    await expect(reorder("customer", "old-order", input)).resolves.toEqual({ unavailable: [] });
    expect(mock.findOrderById).toHaveBeenCalledWith("customer", "old-order");
    expect(mock.findAddress).toHaveBeenCalledWith("customer", "new-address");
    expect(mock.prepareCartItem).toHaveBeenCalledWith(expect.objectContaining({ menuItemId: "pizza", variantId: "large", quantity: 2 }), ["cheese"]);
    expect(mock.createReorderCart).toHaveBeenCalledWith("customer", "shop", [expect.objectContaining({ unitPrice: 1200, quantity: 2, notes: "Extra crispy" })]);
  });

  it("leaves the cart alone when delivery is out of range or the address is not owned", async () => {
    mock.findAddress.mockResolvedValueOnce({ latitude: 24.86, longitude: 67.01 }).mockResolvedValueOnce(null);
    await expect(reorder("customer", "old-order", input)).rejects.toMatchObject({ code: "OUT_OF_DELIVERY_AREA" });
    await expect(reorder("customer", "old-order", input)).rejects.toMatchObject({ code: "ADDRESS_NOT_FOUND" });
    expect(mock.createReorderCart).not.toHaveBeenCalled();
  });

  it("supports pickup and reports unavailable lines without silently substituting them", async () => {
    const deal = { ...pizza, menuItemId: "fries", variantId: null, name: "Old Family Deal" };
    const unavailable = { ...pizza, name: "Old topping", menuItemId: "other" };
    mock.findOrderById.mockResolvedValue({ shopId: "shop", status: "rejected", items: [pizza, deal, unavailable] });
    mock.findDeals.mockResolvedValue([{ title: "Old Family Deal" }]);
    mock.prepareCartItem.mockImplementation(async (line) => {
      if (line.menuItemId === "other") throw new AppError("Option no longer exists", 409);
      return { ...pizza, unitPrice: 1200 };
    });
    await expect(reorder("customer", "old-order", { fulfillment: "takeaway" })).resolves.toEqual({ unavailable: ["Old Family Deal", "Old topping"] });
    expect(mock.findAddress).not.toHaveBeenCalled();
    expect(mock.createReorderCart.mock.calls[0]?.[2]).toHaveLength(1);
  });

  it("does not create a cart when nothing is available", async () => {
    mock.prepareCartItem.mockRejectedValue(new AppError("Unavailable", 409));
    await expect(reorder("customer", "old-order", input)).rejects.toMatchObject({ code: "REORDER_ITEMS_UNAVAILABLE" });
    expect(mock.createReorderCart).not.toHaveBeenCalled();
  });
});
