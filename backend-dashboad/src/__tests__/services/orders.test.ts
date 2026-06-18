// Order management system tests
// Covers: ALLOWED_TRANSITIONS state machine, OrdersService.updateOrderStatus,
//         OrdersService.getOrderById, COD/payment method validation

import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mock all dependencies before any import ─────────────────────────────────

vi.mock("../../config/prisma.js", () => ({
  prisma: {
    $transaction: vi.fn(),
    shop:  { findUnique: vi.fn(), findFirst: vi.fn() },
    order: { findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn(), create: vi.fn() },
    notification:  { create: vi.fn().mockResolvedValue({}) },
    subscription:  { upsert: vi.fn().mockResolvedValue({}) },
    customerAddress: { findFirst: vi.fn() },
    menuItem: { findMany: vi.fn() },
    variant:  { findMany: vi.fn() },
  },
}));

vi.mock("../../features/inventory/inventory.service.js", () => ({
  reserveOrderInventoryInTx:    vi.fn().mockResolvedValue({ reserved: true, errors: [] }),
  consumeReservedInventoryInTx: vi.fn().mockResolvedValue({ applied: true, alreadyProcessed: false, movementCount: 1, errors: [] }),
  releaseReservedInventoryInTx: vi.fn().mockResolvedValue(undefined),
  restockConsumedInventoryInTx: vi.fn().mockResolvedValue({ restocked: true, itemCount: 1 }),
  syncInventoryAlertNotifications: vi.fn().mockResolvedValue(undefined),
  parseSelectedModifiers:       vi.fn().mockReturnValue([]),
}));

vi.mock("../../core/realtime/orderEmitter.js", () => ({
  emitOrderStatus: vi.fn(),
  emitNewOrder:    vi.fn(),
}));

vi.mock("../../queues/queues.js", () => ({
  orderQueue: { add: vi.fn().mockResolvedValue({}) },
}));

vi.mock("../../customer/notifications/notifications.service.js", () => ({
  default: { sendOrderStatusToCustomer: vi.fn() },
}));

vi.mock("../../features/shop/loyalty.service.js", () => ({
  LoyaltyService: {
    awardPointsForOrder:  vi.fn().mockResolvedValue({}),
    previewRedemption:    vi.fn().mockResolvedValue(null),
    redeemInTx:           vi.fn().mockResolvedValue({}),
  },
}));

vi.mock("../../services/quota.service.js", () => ({
  QuotaService: {
    assertOrderAllowed: vi.fn().mockResolvedValue(undefined),
    assertWithinQuota:  vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock("../../services/receipt.service.js", () => ({
  ReceiptService: { sendReceipt: vi.fn() },
}));

vi.mock("../../features/tables/tables.service.js", () => ({
  default: { occupyTableInTx: vi.fn().mockResolvedValue("table-1"), releaseTableInTx: vi.fn().mockResolvedValue({}) },
}));

vi.mock("../../admin/shared/admin.utils.js", () => ({
  toNumber: (v: unknown) => Number(v),
}));

vi.mock("../../utils/time.utils.js", () => ({
  isShopOpenNow: vi.fn().mockReturnValue(true),
}));

vi.mock("../../utils/geo.utils.js", () => ({
  isWithinServiceRadius: vi.fn().mockReturnValue(true),
}));

import * as prismaMod from "../../config/prisma.js";
import ordersService from "../../features/orders/orders.service.js";
import { ALLOWED_TRANSITIONS } from "../../features/orders/orders.enums.js";
import { consumeReservedInventoryInTx, releaseReservedInventoryInTx, restockConsumedInventoryInTx } from "../../features/inventory/inventory.service.js";

const SHOP_ID  = "shop-aaa";
const ORDER_ID = "order-bbb";
const ACTOR_ID = "user-ccc";

// Builds a minimal mock tx for updateOrderStatus
function makeOrderTx(overrides: { orderStatus?: string; tableId?: string | null; customerId?: string | null } = {}) {
  const { orderStatus = "new", tableId = null, customerId = null } = overrides;

  const baseOrder = {
    id:                 ORDER_ID,
    shopId:             SHOP_ID,
    status:             orderStatus,
    tableId,
    customerId,
    totalAmount:        500,
    items:              [],
    customer:           null,
    address:            null,
    paymentTransactions: [],
  };

  return {
    $executeRaw:   vi.fn().mockResolvedValue(0),
    order: {
      findFirst: vi.fn().mockResolvedValue(baseOrder),
      update:    vi.fn().mockImplementation(({ data }) =>
        Promise.resolve({ ...baseOrder, status: data.status }),
      ),
    },
    notification: { create: vi.fn().mockResolvedValue({}) },
    customer:     { findUnique: vi.fn().mockResolvedValue(null) },
    shopProfile:  { findUnique: vi.fn().mockResolvedValue(null) },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(consumeReservedInventoryInTx).mockResolvedValue({ applied: true, alreadyProcessed: false, movementCount: 1, errors: [] });
  vi.mocked(releaseReservedInventoryInTx).mockResolvedValue(undefined);
  vi.mocked(restockConsumedInventoryInTx).mockResolvedValue({ restocked: true, itemCount: 1 });
});

// ─────────────────────────────────────────────────────────────────────────────
// ALLOWED_TRANSITIONS — state machine rules (pure data)
// ─────────────────────────────────────────────────────────────────────────────

describe("ALLOWED_TRANSITIONS state machine", () => {
  it("new can only go to accepted or cancelled", () => {
    expect(ALLOWED_TRANSITIONS["new"]).toContain("accepted");
    expect(ALLOWED_TRANSITIONS["new"]).toContain("cancelled");
    expect(ALLOWED_TRANSITIONS["new"]).not.toContain("preparing");
    expect(ALLOWED_TRANSITIONS["new"]).not.toContain("delivered");
  });

  it("accepted can go to preparing or cancelled", () => {
    expect(ALLOWED_TRANSITIONS["accepted"]).toContain("preparing");
    expect(ALLOWED_TRANSITIONS["accepted"]).toContain("cancelled");
    expect(ALLOWED_TRANSITIONS["accepted"]).not.toContain("ready");
    expect(ALLOWED_TRANSITIONS["accepted"]).not.toContain("delivered");
  });

  it("preparing can go to ready or cancelled", () => {
    expect(ALLOWED_TRANSITIONS["preparing"]).toContain("ready");
    expect(ALLOWED_TRANSITIONS["preparing"]).toContain("cancelled");
    expect(ALLOWED_TRANSITIONS["preparing"]).not.toContain("delivered");
  });

  it("ready can go to dispatched, delivered, or cancelled", () => {
    expect(ALLOWED_TRANSITIONS["ready"]).toContain("dispatched");
    expect(ALLOWED_TRANSITIONS["ready"]).toContain("delivered");
    expect(ALLOWED_TRANSITIONS["ready"]).toContain("cancelled");
  });

  it("dispatched can only go to delivered or cancelled", () => {
    expect(ALLOWED_TRANSITIONS["dispatched"]).toContain("delivered");
    expect(ALLOWED_TRANSITIONS["dispatched"]).toContain("cancelled");
    expect(ALLOWED_TRANSITIONS["dispatched"]).not.toContain("ready");
  });

  it("delivered is a terminal state — no further transitions", () => {
    expect(ALLOWED_TRANSITIONS["delivered"]).toHaveLength(0);
  });

  it("cancelled is a terminal state — no further transitions", () => {
    expect(ALLOWED_TRANSITIONS["cancelled"]).toHaveLength(0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// OrdersService.getOrderById
// ─────────────────────────────────────────────────────────────────────────────

describe("getOrderById", () => {
  it("throws 404 when order does not exist", async () => {
    (prismaMod.prisma.order.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    await expect(ordersService.getOrderById(SHOP_ID, "nonexistent"))
      .rejects.toMatchObject({ statusCode: 404, message: "Order not found" });
  });

  it("returns the order when found", async () => {
    const mockOrder = { id: ORDER_ID, shopId: SHOP_ID, status: "new", items: [], customer: null, address: null, paymentTransactions: [] };
    (prismaMod.prisma.order.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(mockOrder);

    const result = await ordersService.getOrderById(SHOP_ID, ORDER_ID);

    expect(result).toMatchObject({ id: ORDER_ID, status: "new" });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// OrdersService.updateOrderStatus — transition guards
// ─────────────────────────────────────────────────────────────────────────────

describe("updateOrderStatus — invalid transitions", () => {
  it("throws 422 when trying to advance from new → preparing (skipping accepted)", async () => {
    const tx = makeOrderTx({ orderStatus: "new" });
    (prismaMod.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation((fn: Function) => fn(tx));

    await expect(
      ordersService.updateOrderStatus(SHOP_ID, ORDER_ID, { status: "preparing" } as any, ACTOR_ID, "operator"),
    ).rejects.toMatchObject({ statusCode: 422 });
  });

  it("throws 422 when trying to cancel a delivered order (terminal state)", async () => {
    const tx = makeOrderTx({ orderStatus: "delivered" });
    (prismaMod.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation((fn: Function) => fn(tx));

    await expect(
      ordersService.updateOrderStatus(SHOP_ID, ORDER_ID, { status: "cancelled" } as any, ACTOR_ID, "operator"),
    ).rejects.toMatchObject({ statusCode: 422 });
  });

  it("throws 422 when trying to accept a cancelled order (terminal state)", async () => {
    const tx = makeOrderTx({ orderStatus: "cancelled" });
    (prismaMod.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation((fn: Function) => fn(tx));

    await expect(
      ordersService.updateOrderStatus(SHOP_ID, ORDER_ID, { status: "accepted" } as any, ACTOR_ID, "operator"),
    ).rejects.toMatchObject({ statusCode: 422 });
  });

  it("throws 404 when order does not exist", async () => {
    const tx = {
      $executeRaw: vi.fn().mockResolvedValue(0),
      order:       { findFirst: vi.fn().mockResolvedValue(null) },
    };
    (prismaMod.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation((fn: Function) => fn(tx));

    await expect(
      ordersService.updateOrderStatus(SHOP_ID, ORDER_ID, { status: "accepted" } as any, ACTOR_ID, "operator"),
    ).rejects.toMatchObject({ statusCode: 404, message: "Order not found" });
  });
});

describe("updateOrderStatus — valid transitions", () => {
  it("new → accepted: updates order status and creates notification", async () => {
    const tx = makeOrderTx({ orderStatus: "new" });
    (prismaMod.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation((fn: Function) => fn(tx));

    const result = await ordersService.updateOrderStatus(
      SHOP_ID, ORDER_ID, { status: "accepted" } as any, ACTOR_ID, "operator",
    );

    expect(tx.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: ORDER_ID },
        data:  { status: "accepted" },
      }),
    );
    expect(tx.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          shopId:        SHOP_ID,
          referenceId:   ORDER_ID,
          referenceType: "order",
        }),
      }),
    );
    expect(result.status).toBe("accepted");
  });

  it("accepted → preparing: triggers consumeReservedInventoryInTx (stock consumption)", async () => {
    const tx = makeOrderTx({ orderStatus: "accepted" });
    (prismaMod.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation((fn: Function) => fn(tx));

    await ordersService.updateOrderStatus(
      SHOP_ID, ORDER_ID, { status: "preparing" } as any, ACTOR_ID, "operator",
    );

    expect(consumeReservedInventoryInTx).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ shopId: SHOP_ID, orderId: ORDER_ID }),
    );
  });

  it("accepted → preparing: throws 400 when inventory consumption fails", async () => {
    const tx = makeOrderTx({ orderStatus: "accepted" });
    (prismaMod.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation((fn: Function) => fn(tx));
    vi.mocked(consumeReservedInventoryInTx).mockResolvedValue({
      applied: false, alreadyProcessed: false, movementCount: 0, errors: ["Insufficient stock for Flour"],
    });

    await expect(
      ordersService.updateOrderStatus(SHOP_ID, ORDER_ID, { status: "preparing" } as any, ACTOR_ID, "operator"),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("new → cancelled: triggers releaseReservedInventoryInTx (before preparing)", async () => {
    const tx = makeOrderTx({ orderStatus: "new" });
    (prismaMod.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation((fn: Function) => fn(tx));

    await ordersService.updateOrderStatus(
      SHOP_ID, ORDER_ID, { status: "cancelled" } as any, ACTOR_ID, "operator",
    );

    expect(releaseReservedInventoryInTx).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ shopId: SHOP_ID, orderId: ORDER_ID }),
    );
  });

  it("preparing → cancelled: triggers restockConsumedInventoryInTx (late cancel)", async () => {
    const tx = makeOrderTx({ orderStatus: "preparing" });
    (prismaMod.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation((fn: Function) => fn(tx));

    await ordersService.updateOrderStatus(
      SHOP_ID, ORDER_ID, { status: "cancelled" } as any, ACTOR_ID, "operator",
    );

    expect(restockConsumedInventoryInTx).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ shopId: SHOP_ID, orderId: ORDER_ID }),
    );
    // Must NOT release reservation (stock was already consumed at "preparing")
    expect(releaseReservedInventoryInTx).not.toHaveBeenCalled();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// createOrder — validation guards (shop-level)
// ─────────────────────────────────────────────────────────────────────────────

describe("createOrder — shop validation", () => {
  it("throws 404 when shop does not exist", async () => {
    (prismaMod.prisma.shop.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    await expect(
      ordersService.createOrder(
        { shopId: SHOP_ID, items: [{ menuItemId: "m1", quantity: 1 }], orderType: "takeaway" } as any,
        ACTOR_ID,
      ),
    ).rejects.toMatchObject({ statusCode: 404, message: "Shop not found" });
  });

  it("throws 403 when shop is suspended", async () => {
    (prismaMod.prisma.shop.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      status: "suspended",
      isAcceptingOrders: true,
      settings: null,
    });

    await expect(
      ordersService.createOrder(
        { shopId: SHOP_ID, items: [{ menuItemId: "m1", quantity: 1 }], orderType: "takeaway" } as any,
        ACTOR_ID,
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("throws 503 when shop is not accepting orders", async () => {
    (prismaMod.prisma.shop.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      status: "active",
      isAcceptingOrders: false,
      settings: null,
    });

    await expect(
      ordersService.createOrder(
        { shopId: SHOP_ID, items: [{ menuItemId: "m1", quantity: 1 }], orderType: "takeaway" } as any,
        ACTOR_ID,
      ),
    ).rejects.toMatchObject({ statusCode: 503 });
  });

  it("throws 400 when COD is not in enabled payment methods", async () => {
    (prismaMod.prisma.shop.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      status: "active",
      isAcceptingOrders: true,
      settings: {
        enabledPaymentMethods: ["jazzcash", "easypaisa"], // no cash
        allowPreOrders:        true,
        maxConcurrentOrders:   0,
      },
    });

    await expect(
      ordersService.createOrder(
        {
          shopId: SHOP_ID,
          items: [{ menuItemId: "m1", quantity: 1 }],
          orderType: "takeaway",
          paymentType: "cash",
        } as any,
        ACTOR_ID,
      ),
    ).rejects.toMatchObject({
      statusCode: 400,
      code: "PAYMENT_METHOD_NOT_ALLOWED",
    });
  });

  it("allows COD (cash) when cash is in enabled payment methods", async () => {
    (prismaMod.prisma.shop.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      status: "active",
      isAcceptingOrders: true,
      settings: {
        enabledPaymentMethods: ["cash"],
        allowPreOrders:        true,
        maxConcurrentOrders:   0,
        minOrderAmount:        0,
        deliveryFee:           50,
        freeDeliveryMin:       0,
        taxRate:               0,
        autoAcceptOrders:      false,
        orderRejectionTimeoutMinutes: null,
      },
    });

    // Mock the $transaction to return an order (order creation succeeds)
    const fakeOrder = { id: ORDER_ID, shopId: SHOP_ID, status: "new", customerId: null, items: [], customer: null, address: null, paymentTransactions: [] };
    (prismaMod.prisma.$transaction as ReturnType<typeof vi.fn>).mockResolvedValue(fakeOrder);
    (prismaMod.prisma.order.count as ReturnType<typeof vi.fn>).mockResolvedValue(0);

    // Should not throw — passes payment method validation
    const result = await ordersService.createOrder(
      {
        shopId: SHOP_ID,
        items: [{ menuItemId: "m1", quantity: 1 }],
        orderType: "takeaway",
        paymentType: "cash",
      } as any,
      ACTOR_ID,
    );

    expect(result).toMatchObject({ id: ORDER_ID });
  });

  it("throws 503 when max concurrent orders is reached", async () => {
    (prismaMod.prisma.shop.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      status: "active",
      isAcceptingOrders: true,
      settings: {
        enabledPaymentMethods: ["cash"],
        allowPreOrders:        true,
        maxConcurrentOrders:   5,
      },
    });
    // 5 active orders — at capacity
    (prismaMod.prisma.order.count as ReturnType<typeof vi.fn>).mockResolvedValue(5);

    await expect(
      ordersService.createOrder(
        { shopId: SHOP_ID, items: [{ menuItemId: "m1", quantity: 1 }], orderType: "takeaway", paymentType: "cash" } as any,
        ACTOR_ID,
      ),
    ).rejects.toMatchObject({
      statusCode: 503,
      code: "MAX_CONCURRENT_ORDERS",
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// normalizePaymentMethods behaviour (tested via shop validation)
// ─────────────────────────────────────────────────────────────────────────────

describe("normalizePaymentMethods — payment type expansion", () => {
  beforeEach(() => {
    // Base shop: active, accepting orders, no concurrent limit, open 24h
    (prismaMod.prisma.shop.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      status: "active",
      isAcceptingOrders: true,
      settings: {
        allowPreOrders:      true,
        maxConcurrentOrders: 0,
        enabledPaymentMethods: [], // overridden per test
      },
    });
  });

  it('"online" in enabledPaymentMethods expands to jazzcash + easypaisa', async () => {
    (prismaMod.prisma.shop.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      status: "active",
      isAcceptingOrders: true,
      settings: {
        enabledPaymentMethods: ["online"],
        allowPreOrders:        true,
        maxConcurrentOrders:   0,
        minOrderAmount:        0,
        deliveryFee:           50,
        freeDeliveryMin:       0,
        taxRate:               0,
        autoAcceptOrders:      false,
        orderRejectionTimeoutMinutes: null,
      },
    });
    const fakeOrder = { id: ORDER_ID, shopId: SHOP_ID, status: "new", customerId: null, items: [], customer: null, address: null, paymentTransactions: [] };
    (prismaMod.prisma.$transaction as ReturnType<typeof vi.fn>).mockResolvedValue(fakeOrder);
    (prismaMod.prisma.order.count as ReturnType<typeof vi.fn>).mockResolvedValue(0);

    // jazzcash should be allowed (online → expanded to jazzcash)
    const result = await ordersService.createOrder(
      { shopId: SHOP_ID, items: [{ menuItemId: "m1", quantity: 1 }], orderType: "takeaway", paymentType: "jazzcash" } as any,
      ACTOR_ID,
    );
    expect(result.id).toBe(ORDER_ID);
  });

  it("empty enabledPaymentMethods defaults to cash-only", async () => {
    (prismaMod.prisma.shop.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      status: "active",
      isAcceptingOrders: true,
      settings: {
        enabledPaymentMethods: [], // empty — should default to cash
        allowPreOrders:        true,
        maxConcurrentOrders:   0,
      },
    });

    await expect(
      ordersService.createOrder(
        { shopId: SHOP_ID, items: [{ menuItemId: "m1", quantity: 1 }], orderType: "takeaway", paymentType: "jazzcash" } as any,
        ACTOR_ID,
      ),
    ).rejects.toMatchObject({ statusCode: 400, code: "PAYMENT_METHOD_NOT_ALLOWED" });
  });

  it("non-array enabledPaymentMethods defaults to cash-only", async () => {
    (prismaMod.prisma.shop.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      status: "active",
      isAcceptingOrders: true,
      settings: {
        enabledPaymentMethods: "invalid", // non-array
        allowPreOrders:        true,
        maxConcurrentOrders:   0,
      },
    });

    await expect(
      ordersService.createOrder(
        { shopId: SHOP_ID, items: [{ menuItemId: "m1", quantity: 1 }], orderType: "takeaway", paymentType: "jazzcash" } as any,
        ACTOR_ID,
      ),
    ).rejects.toMatchObject({ statusCode: 400, code: "PAYMENT_METHOD_NOT_ALLOWED" });
  });
});
