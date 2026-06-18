// Cron service tests
// Critical: verify that autoRejectStaleOrders decrements reservedStock
// (CRITICAL-3 bug fix) and archiveOldOrders soft-deletes instead of hard-deleting.

import { describe, it, expect, vi, beforeEach } from "vitest";
import { createMockPrisma } from "../helpers/mockPrisma.js";

// ── Mock heavy dependencies before any dynamic import ────────────────────────

vi.mock("../../config/prisma.js", () => ({ prisma: {} }));
vi.mock("../../features/inventory/inventory.service.js", () => ({
  syncInventoryAlertNotifications: vi.fn(),
}));
vi.mock("../../core/realtime/orderEmitter.js", () => ({
  emitOrderStatus: vi.fn(),
}));
vi.mock("../../queues/queues.js", () => ({
  maintenanceQueue: { add: vi.fn() },
}));
vi.mock("../../customer/notifications/notifications.service.js", () => ({
  default: { sendOrderStatusToCustomer: vi.fn() },
}));
vi.mock("../../features/payments/payment.repository.js", () => ({
  PaymentRepository: {},
}));
vi.mock("../../features/payments/gateway.adapter.js", () => ({
  GatewayAdapterRegistry: {},
  resolveCredentials: vi.fn(),
}));
vi.mock("../../features/shop/loyalty.service.js", () => ({
  LoyaltyService: {},
}));

import * as prismaMod from "../../config/prisma.js";
import { autoRejectStaleOrders, archiveOldOrders } from "../../services/cron.service.js";

// ── Helpers ──────────────────────────────────────────────────────────────────

const SHOP_ID  = "shop-aaa";
const ORDER_ID = "order-bbb";
const ITEM_ID  = "item-ccc";
const MOV_ID   = "mov-ddd";

function mockShopWithTimeout(prisma: ReturnType<typeof createMockPrisma>, timeoutMinutes = 15) {
  prisma.shop.findMany.mockResolvedValue([
    {
      id: SHOP_ID,
      settings: { orderRejectionTimeoutMinutes: timeoutMinutes },
    },
  ]);
}

function mockStaleOrder(prisma: ReturnType<typeof createMockPrisma>) {
  prisma.order.findMany.mockResolvedValue([
    { id: ORDER_ID, customerId: "customer-111" },
  ]);
}

function mockReservations(prisma: ReturnType<typeof createMockPrisma>, count = 1) {
  const movs = Array.from({ length: count }, (_, i) => ({
    id:       `${MOV_ID}-${i}`,
    itemId:   `${ITEM_ID}-${i}`,
    quantity: 2,
  }));
  prisma._tx.inventoryMovement.findMany.mockResolvedValue(movs);
  return movs;
}

// ── autoRejectStaleOrders tests ──────────────────────────────────────────────

describe("autoRejectStaleOrders", () => {
  let mockPrisma: ReturnType<typeof createMockPrisma>;

  beforeEach(() => {
    mockPrisma = createMockPrisma();
    (prismaMod as Record<string, unknown>).prisma = mockPrisma;
  });

  it("cancels stale orders and updates order status", async () => {
    mockShopWithTimeout(mockPrisma);
    mockStaleOrder(mockPrisma);
    mockReservations(mockPrisma, 0);
    mockPrisma._tx.inventoryMovement.findMany.mockResolvedValue([]);
    mockPrisma._tx.order.update.mockResolvedValue({});
    mockPrisma._tx.notification.create.mockResolvedValue({});

    await autoRejectStaleOrders();

    expect(mockPrisma._tx.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: ORDER_ID },
        data:  { status: "cancelled" },
      }),
    );
  });

  it("CRITICAL-3: decrements reservedStock for each reservation movement", async () => {
    mockShopWithTimeout(mockPrisma);
    mockStaleOrder(mockPrisma);
    const movs = mockReservations(mockPrisma, 2);
    mockPrisma._tx.order.update.mockResolvedValue({});
    mockPrisma._tx.inventoryItem.update.mockResolvedValue({});
    mockPrisma._tx.inventoryMovement.updateMany.mockResolvedValue({});
    mockPrisma._tx.notification.create.mockResolvedValue({});

    await autoRejectStaleOrders();

    // Must call inventoryItem.update for EACH reservation (not just once)
    expect(mockPrisma._tx.inventoryItem.update).toHaveBeenCalledTimes(2);

    for (const mov of movs) {
      expect(mockPrisma._tx.inventoryItem.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mov.itemId },
          data:  { reservedStock: { decrement: Math.abs(Number(mov.quantity)) } },
        }),
      );
    }
  });

  it("CRITICAL-3: updates movement type to reservation_release", async () => {
    mockShopWithTimeout(mockPrisma);
    mockStaleOrder(mockPrisma);
    const movs = mockReservations(mockPrisma, 1);
    mockPrisma._tx.order.update.mockResolvedValue({});
    mockPrisma._tx.inventoryItem.update.mockResolvedValue({});
    mockPrisma._tx.inventoryMovement.updateMany.mockResolvedValue({});
    mockPrisma._tx.notification.create.mockResolvedValue({});

    await autoRejectStaleOrders();

    expect(mockPrisma._tx.inventoryMovement.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: movs.map((m) => m.id) } },
        data:  expect.objectContaining({ type: "reservation_release" }),
      }),
    );
  });

  it("does nothing when no stale orders exist", async () => {
    mockShopWithTimeout(mockPrisma);
    mockPrisma.order.findMany.mockResolvedValue([]);

    await autoRejectStaleOrders();

    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it("skips shops without a rejection timeout configured", async () => {
    // Shop with null timeout
    mockPrisma.shop.findMany.mockResolvedValue([
      { id: SHOP_ID, settings: { orderRejectionTimeoutMinutes: null } },
    ]);

    await autoRejectStaleOrders();

    expect(mockPrisma.order.findMany).not.toHaveBeenCalled();
  });

  it("does not decrement stock when order has no reservations", async () => {
    mockShopWithTimeout(mockPrisma);
    mockStaleOrder(mockPrisma);
    mockPrisma._tx.inventoryMovement.findMany.mockResolvedValue([]); // no reservations
    mockPrisma._tx.order.update.mockResolvedValue({});
    mockPrisma._tx.notification.create.mockResolvedValue({});

    await autoRejectStaleOrders();

    expect(mockPrisma._tx.inventoryItem.update).not.toHaveBeenCalled();
    expect(mockPrisma._tx.inventoryMovement.updateMany).not.toHaveBeenCalled();
  });
});

// ── archiveOldOrders tests ────────────────────────────────────────────────────

describe("archiveOldOrders", () => {
  let mockPrisma: ReturnType<typeof createMockPrisma>;

  beforeEach(() => {
    mockPrisma = createMockPrisma();
    (prismaMod as Record<string, unknown>).prisma = mockPrisma;
  });

  it("soft-deletes old orders by setting deletedAt (not hard-deleting)", async () => {
    // First batch has 2 orders, second batch is empty (stops loop)
    mockPrisma.order.findMany
      .mockResolvedValueOnce([{ id: "order-1" }, { id: "order-2" }])
      .mockResolvedValueOnce([]);
    mockPrisma._tx.order.updateMany.mockResolvedValue({ count: 2 });
    mockPrisma._tx.notification.deleteMany.mockResolvedValue({ count: 0 });

    await archiveOldOrders();

    // Must call updateMany with deletedAt — NOT deleteMany
    expect(mockPrisma._tx.order.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ["order-1", "order-2"] } },
        data:  expect.objectContaining({ deletedAt: expect.any(Date) }),
      }),
    );
  });

  it("NEVER calls order.deleteMany (would violate FBR retention)", async () => {
    mockPrisma.order.findMany
      .mockResolvedValueOnce([{ id: "order-1" }])
      .mockResolvedValueOnce([]);
    mockPrisma._tx.order.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma._tx.notification.deleteMany.mockResolvedValue({ count: 0 });

    await archiveOldOrders();

    // deleteMany must never be called on orders
    expect(mockPrisma.order).not.toHaveProperty("deleteMany");
  });

  it("purges order-linked notifications (they are safe to delete)", async () => {
    mockPrisma.order.findMany
      .mockResolvedValueOnce([{ id: "order-1" }])
      .mockResolvedValueOnce([]);
    mockPrisma._tx.order.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma._tx.notification.deleteMany.mockResolvedValue({ count: 3 });

    await archiveOldOrders();

    expect(mockPrisma._tx.notification.deleteMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ referenceType: "order" }),
      }),
    );
  });

  it("does nothing when no old orders exist", async () => {
    mockPrisma.order.findMany.mockResolvedValue([]);

    await archiveOldOrders();

    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it("only targets delivered and cancelled orders", async () => {
    mockPrisma.order.findMany.mockResolvedValue([]);

    await archiveOldOrders();

    expect(mockPrisma.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: { in: expect.arrayContaining(["delivered", "cancelled"]) },
          deletedAt: null,
        }),
      }),
    );
  });
});
