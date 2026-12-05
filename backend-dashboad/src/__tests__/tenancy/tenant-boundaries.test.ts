import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { findOrder, findOrderItem, findCart, removeImage } = vi.hoisted(() => ({
  findOrder: vi.fn(),
  findOrderItem: vi.fn(),
  findCart: vi.fn(),
  removeImage: vi.fn(),
}));

vi.mock("../../config/prisma.js", () => ({
  prisma: { order: { findFirst: findOrder }, orderItem: { findFirst: findOrderItem } },
}));
vi.mock("../../config/supabaseClient.js", () => ({
  supabaseAdmin: { storage: { from: () => ({ remove: removeImage }) } },
}));
vi.mock("../../customer/orders/orders.repository.js", () => ({
  CustomerOrdersRepository: { findCartWithItems: findCart },
}));
vi.mock("../../core/realtime/orderEmitter.js", () => ({
  emitNewOrder: vi.fn(),
  emitOrderStatus: vi.fn(),
}));

import orderService from "../../customer/orders/orders.service.js";
import { deleteShopImage } from "../../features/Upload/upload.service.js";

beforeEach(() => vi.resetAllMocks());

describe("customer-scoped order retries", () => {
  const retry = { actorUserId: "user-a", orderType: "takeaway", idempotencyKey: "same-key" } as const;

  it("looks up the same key within each customer's orders", async () => {
    findOrder.mockImplementation(async ({ where }) => {
      if (where.customerId === "customer-a") return { id: "order-a", idempotencyFingerprint: null };
      return { id: "order-b", idempotencyFingerprint: null };
    });

    await expect(orderService.placeOrder("customer-a", retry))
      .resolves.toEqual({ order: { id: "order-a" }, payment: null });
    await expect(orderService.placeOrder("customer-b", { ...retry, actorUserId: "user-b" }))
      .resolves.toEqual({ order: { id: "order-b" }, payment: null });
    expect(findOrder.mock.calls.map(([query]) => query.where)).toEqual([
      { customerId: "customer-a", idempotencyKey: "same-key" },
      { customerId: "customer-b", idempotencyKey: "same-key" },
    ]);
    expect(findCart).not.toHaveBeenCalled();
  });

  it("rejects changed details for a completed checkout key", async () => {
    const fingerprint = createHash("sha256")
      .update(JSON.stringify(["takeaway", null, "cash", null, null, null, null, null]))
      .digest("hex");
    findOrder.mockResolvedValue({ id: "order-a", idempotencyFingerprint: fingerprint });

    await expect(orderService.placeOrder("customer-a", { ...retry, paymentType: "cash" }))
      .resolves.toEqual({ order: { id: "order-a" }, payment: null });
    await expect(orderService.placeOrder("customer-a", { ...retry, paymentType: "jazzcash" }))
      .rejects.toMatchObject({ statusCode: 409, code: "IDEMPOTENCY_CONFLICT" });
  });

  it("recovers a concurrent completion after the cart was consumed", async () => {
    findOrder.mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "order-a", idempotencyFingerprint: null });
    findCart.mockResolvedValue(null);

    await expect(orderService.placeOrder("customer-a", retry))
      .resolves.toEqual({ order: { id: "order-a" }, payment: null });
  });
});

describe("shop storage ownership", () => {
  const shopAKey = "shops/shop-a/menu-items/1780000000000-deadbeef.webp";

  it("allows the owning shop to remove its image and keeps retries safe", async () => {
    removeImage.mockResolvedValue({ data: [], error: null });

    await expect(deleteShopImage("shop-a", shopAKey)).resolves.toBeUndefined();
    expect(removeImage).toHaveBeenCalledWith([shopAKey]);
  });

  it("preserves a legacy storage key captured by an order", async () => {
    findOrderItem.mockResolvedValue({ id: "order-item" });
    await expect(deleteShopImage("shop-a", shopAKey)).rejects.toMatchObject({ statusCode: 409, code: "MEDIA_IN_USE" });
    expect(removeImage).not.toHaveBeenCalled();
  });

  it.each([
    shopAKey,
    "menu-items/1780000000000-deadbeef.webp",
    "customers/customer-a/general/1780000000000-deadbeef.webp",
  ])("leaves the storage provider untouched for an unowned key", async key => {
    await expect(deleteShopImage("shop-b", key)).rejects.toMatchObject({ statusCode: 404 });
    expect(removeImage).not.toHaveBeenCalled();
  });
});
