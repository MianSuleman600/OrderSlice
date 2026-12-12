// Customer notification service tests
// Covers: getNotifications, markAsRead, markAllAsRead, getUnreadCount (bell icon),
//         registerToken, unregisterToken, getPreferences, updatePreferences,
//         sendOrderStatusToCustomer

import { describe, it, expect, vi, beforeEach } from "vitest";

const { createManyAndReturn, emitNewNotification } = vi.hoisted(() => ({
  createManyAndReturn: vi.fn(), emitNewNotification: vi.fn(),
}));
vi.mock("../../core/realtime/notificationEmitter.js", () => ({ emitNewNotification }));

// ── Mock all dependencies before any import ─────────────────────────────────

vi.mock("../../customer/notifications/notifications.repository.js", () => ({
  CustomerNotificationsRepository: {
    findMany:                vi.fn(),
    countAll:                vi.fn(),
    countUnread:             vi.fn(),
    findById:                vi.fn(),
    markAsRead:              vi.fn().mockResolvedValue({}),
    markAllAsRead:           vi.fn().mockResolvedValue({}),
    upsertDeviceToken:       vi.fn().mockResolvedValue({}),
    deleteDeviceToken:       vi.fn().mockResolvedValue({}),
    getPreferences:          vi.fn(),
    updatePreferences:       vi.fn(),
    filterPromoOptIn:        vi.fn().mockResolvedValue([]),
    findTokensByCustomerIds: vi.fn().mockResolvedValue([]),
    deleteInvalidTokens:     vi.fn().mockResolvedValue({}),
  },
}));

vi.mock("../../services/firebase-admin.js", () => ({
  sendPushNotification: vi.fn().mockResolvedValue({ success: 0, failure: 0, invalidTokens: [] }),
}));

vi.mock("../../config/prisma.js", () => ({
  prisma: {
    notification: {
      create:     vi.fn().mockResolvedValue({ id: "notif-1" }),
      createMany: vi.fn().mockResolvedValue({ count: 0 }),
      createManyAndReturn,
    },
    customer:  { findMany: vi.fn().mockResolvedValue([]) },
    savedShop: { findMany: vi.fn().mockResolvedValue([]) },
    profile:   { findMany: vi.fn().mockResolvedValue([]) },
    $transaction: async (run: (tx: { notification: { createManyAndReturn: typeof createManyAndReturn } }) => unknown) =>
      run({ notification: { createManyAndReturn } }),
  },
}));

import { CustomerNotificationsRepository } from "../../customer/notifications/notifications.repository.js";
import notificationsService from "../../customer/notifications/notifications.service.js";

const CUSTOMER_ID = "customer-aaa";
const SHOP_ID     = "shop-bbb";
const ORDER_ID    = "order-ccc";
const NOTIF_ID    = "notif-ddd";

// Helper: cast to any for easy mockReturnValue calls — test-only, intentional
const repo = CustomerNotificationsRepository as any;

beforeEach(() => {
  vi.clearAllMocks();
  // Re-apply defaults that get cleared by clearAllMocks
  repo.markAsRead.mockResolvedValue({});
  repo.markAllAsRead.mockResolvedValue({});
  repo.upsertDeviceToken.mockResolvedValue({});
  repo.deleteDeviceToken.mockResolvedValue({});
  repo.findTokensByCustomerIds.mockResolvedValue([]);
  repo.deleteInvalidTokens.mockResolvedValue({});
});

// ── getNotifications ──────────────────────────────────────────────────────────

describe("getNotifications", () => {
  it("paginates unread results against the unread total", async () => {
    repo.findMany.mockResolvedValue([]);
    repo.countUnread.mockResolvedValue(42);
    const result = await notificationsService.getNotifications(CUSTOMER_ID, { limit: 30, offset: 30, unread: true });
    expect(repo.findMany).toHaveBeenCalledWith(CUSTOMER_ID, 30, 30, true);
    expect(repo.countAll).not.toHaveBeenCalled();
    expect(result).toMatchObject({ total: 42, unreadCount: 42 });
  });
  it("returns mapped notifications with total and unreadCount", async () => {
    const raw = [
      {
        id:        NOTIF_ID,
        title:     "Order Placed",
        message:   "Your order is placed",
        type:      "info",
        imageUrl:  null,
        deepLink:  "/orders/abc",
        readAt:    null,
        createdAt: new Date("2026-06-12T10:00:00Z"),
        shop:      { profile: { shopName: "Pizza Palace", logoUrl: "https://logo.png" } },
      },
    ];
    repo.findMany.mockResolvedValue(raw);
    repo.countAll.mockResolvedValue(1);
    repo.countUnread.mockResolvedValue(1);

    const result = await notificationsService.getNotifications(CUSTOMER_ID, { limit: 20, offset: 0 });

    expect(result.total).toBe(1);
    expect(result.unreadCount).toBe(1);
    expect(result.notifications).toHaveLength(1);
    expect(result.notifications[0]).toMatchObject({
      id:          NOTIF_ID,
      title:       "Order Placed",
      readAt:      null,
      shopName:    "Pizza Palace",
      shopLogoUrl: "https://logo.png",
    });
  });

  it("returns createdAt as ISO string", async () => {
    const date = new Date("2026-06-12T10:00:00Z");
    repo.findMany.mockResolvedValue([
      { id: "n1", title: "t", message: "m", type: "info", imageUrl: null, deepLink: null, readAt: null, createdAt: date, shop: null },
    ]);
    repo.countAll.mockResolvedValue(1);
    repo.countUnread.mockResolvedValue(0);

    const result = await notificationsService.getNotifications(CUSTOMER_ID, { limit: 20, offset: 0 });

    expect(result.notifications[0]!.createdAt).toBe(date.toISOString());
  });

  it("returns readAt as ISO string when notification has been read", async () => {
    const readAt = new Date("2026-06-12T11:00:00Z");
    repo.findMany.mockResolvedValue([
      { id: "n1", title: "t", message: "m", type: "info", imageUrl: null, deepLink: null,
        readAt, createdAt: new Date(), shop: null },
    ]);
    repo.countAll.mockResolvedValue(1);
    repo.countUnread.mockResolvedValue(0);

    const result = await notificationsService.getNotifications(CUSTOMER_ID, { limit: 20, offset: 0 });

    expect(result.notifications[0]!.readAt).toBe(readAt.toISOString());
  });

  it("handles notification with no shop (shopName and shopLogoUrl null)", async () => {
    repo.findMany.mockResolvedValue([
      { id: "n1", title: "t", message: "m", type: "info", imageUrl: null, deepLink: null,
        readAt: null, createdAt: new Date(), shop: null },
    ]);
    repo.countAll.mockResolvedValue(1);
    repo.countUnread.mockResolvedValue(0);

    const result = await notificationsService.getNotifications(CUSTOMER_ID, { limit: 20, offset: 0 });

    expect(result.notifications[0]!.shopName).toBeNull();
    expect(result.notifications[0]!.shopLogoUrl).toBeNull();
  });
});

describe("live promotion IDs", () => {
  const first = { id: "saved-id-1", customerId: CUSTOMER_ID, createdAt: new Date("2026-06-12T10:00:00Z") };
  const second = { ...first, id: "saved-id-2", customerId: "customer-bbb" };

  it("emits the saved notification ID per customer for shop promotions", async () => {
    const { prisma } = await import("../../config/prisma.js");
    vi.mocked(prisma.savedShop.findMany).mockResolvedValueOnce([{ customerId: CUSTOMER_ID }] as never);
    repo.filterPromoOptIn.mockResolvedValueOnce([CUSTOMER_ID]);
    createManyAndReturn.mockResolvedValueOnce([first]);
    await notificationsService.sendToCustomersOfShop(SHOP_ID, "Offer", "New deal", undefined, "/");
    expect(emitNewNotification).toHaveBeenCalledWith(null, CUSTOMER_ID, expect.objectContaining({ id: first.id, createdAt: first.createdAt.toISOString() }));
  });

  it("emits the matching database ID even if inserted rows come back in a different order", async () => {
    const { prisma } = await import("../../config/prisma.js");
    vi.mocked(prisma.customer.findMany).mockResolvedValueOnce([{ id: first.customerId }, { id: second.customerId }] as never);
    createManyAndReturn.mockResolvedValueOnce([second, first]);
    await notificationsService.broadcastToAllCustomers("Offer", "New deal");
    expect(emitNewNotification).toHaveBeenCalledWith(null, first.customerId, expect.objectContaining({ id: first.id }));
    expect(emitNewNotification).toHaveBeenCalledWith(null, second.customerId, expect.objectContaining({ id: second.id }));
  });
});

// ── getUnreadCount — bell icon ────────────────────────────────────────────────

describe("getUnreadCount (bell icon)", () => {
  it("returns the unread count from the repository", async () => {
    repo.countUnread.mockResolvedValue(7);

    const count = await notificationsService.getUnreadCount(CUSTOMER_ID);

    expect(count).toBe(7);
    expect(repo.countUnread).toHaveBeenCalledWith(CUSTOMER_ID);
  });

  it("returns 0 when all notifications are read", async () => {
    repo.countUnread.mockResolvedValue(0);

    const count = await notificationsService.getUnreadCount(CUSTOMER_ID);

    expect(count).toBe(0);
  });
});

// ── markAsRead ────────────────────────────────────────────────────────────────

describe("markAsRead", () => {
  it("marks a notification as read and returns true", async () => {
    repo.findById.mockResolvedValue({ id: NOTIF_ID, readAt: null });

    const result = await notificationsService.markAsRead(CUSTOMER_ID, NOTIF_ID);

    expect(result).toBe(true);
    expect(repo.markAsRead).toHaveBeenCalledWith(CUSTOMER_ID, NOTIF_ID);
  });

  it("returns true without calling markAsRead when already read (idempotent)", async () => {
    repo.findById.mockResolvedValue({ id: NOTIF_ID, readAt: new Date() });

    const result = await notificationsService.markAsRead(CUSTOMER_ID, NOTIF_ID);

    expect(result).toBe(true);
    expect(repo.markAsRead).not.toHaveBeenCalled();
  });

  it("throws 404 AppError when notification not found", async () => {
    repo.findById.mockResolvedValue(null);

    await expect(notificationsService.markAsRead(CUSTOMER_ID, NOTIF_ID))
      .rejects.toMatchObject({ statusCode: 404, message: "Notification not found" });
  });

  it("scopes the lookup by customerId to prevent IDOR", async () => {
    repo.findById.mockResolvedValue(null);

    await expect(notificationsService.markAsRead("other-customer", NOTIF_ID))
      .rejects.toMatchObject({ statusCode: 404 });

    expect(repo.findById).toHaveBeenCalledWith("other-customer", NOTIF_ID);
  });
});

// ── markAllAsRead ─────────────────────────────────────────────────────────────

describe("markAllAsRead", () => {
  it("delegates to repository.markAllAsRead with customerId", async () => {
    await notificationsService.markAllAsRead(CUSTOMER_ID);

    expect(repo.markAllAsRead).toHaveBeenCalledWith(CUSTOMER_ID);
  });
});

// ── registerToken / unregisterToken ──────────────────────────────────────────

describe("registerToken", () => {
  it("calls upsertDeviceToken and returns {registered: true}", async () => {
    const result = await notificationsService.registerToken(CUSTOMER_ID, "fcm-token-xyz", "web");

    expect(result).toEqual({ registered: true });
    expect(repo.upsertDeviceToken).toHaveBeenCalledWith(CUSTOMER_ID, "fcm-token-xyz", "web");
  });
});

describe("unregisterToken", () => {
  it("calls deleteDeviceToken and returns {unregistered: true}", async () => {
    const result = await notificationsService.unregisterToken(CUSTOMER_ID, "fcm-token-xyz");

    expect(result).toEqual({ unregistered: true });
    expect(repo.deleteDeviceToken).toHaveBeenCalledWith(CUSTOMER_ID, "fcm-token-xyz");
  });
});

// ── getPreferences / updatePreferences ───────────────────────────────────────

describe("getPreferences", () => {
  it("returns preferences from repository", async () => {
    repo.getPreferences.mockResolvedValue({ notifyOrderUpdates: true, notifyPromotions: false });

    const result = await notificationsService.getPreferences(CUSTOMER_ID);

    expect(result).toEqual({ notifyOrderUpdates: true, notifyPromotions: false });
  });

  it("returns safe defaults when preferences row is null", async () => {
    repo.getPreferences.mockResolvedValue(null);

    const result = await notificationsService.getPreferences(CUSTOMER_ID);

    expect(result).toEqual({ notifyOrderUpdates: true, notifyPromotions: true });
  });
});

describe("updatePreferences", () => {
  it("delegates to repository and returns updated preferences", async () => {
    repo.updatePreferences.mockResolvedValue({ notifyOrderUpdates: false, notifyPromotions: true });

    const result = await notificationsService.updatePreferences(
      CUSTOMER_ID,
      { notifyOrderUpdates: false },
    );

    expect(result).toEqual({ notifyOrderUpdates: false, notifyPromotions: true });
    expect(repo.updatePreferences).toHaveBeenCalledWith(
      CUSTOMER_ID,
      { notifyOrderUpdates: false },
    );
  });
});

// ── sendOrderStatusToCustomer ─────────────────────────────────────────────────

describe("sendOrderStatusToCustomer", () => {
  it("creates an in-app notification for the customer", async () => {
    const { prisma } = await import("../../config/prisma.js");

    await notificationsService.sendOrderStatusToCustomer(
      SHOP_ID,
      CUSTOMER_ID,
      ORDER_ID,
      "accepted",
    );

    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          shopId:        SHOP_ID,
          customerId:    CUSTOMER_ID,
          referenceId:   ORDER_ID,
          referenceType: "order",
          type:          "success",
          deepLink:      `/orders/${ORDER_ID}`,
        }),
      }),
    );
  });

  it("uses the correct title for each order status", async () => {
    const { prisma } = await import("../../config/prisma.js");

    const cases: Array<[string, string]> = [
      ["new",        "Order Placed 📝"],
      ["accepted",   "Order Accepted 🎉"],
      ["preparing",  "Preparing Your Order 👨‍🍳"],
      ["ready",      "Order Ready! 🛵"],
      ["dispatched", "Order Dispatched 🚀"],
      ["delivered",  "Order Delivered ✅"],
      ["cancelled",  "Order Cancelled ❌"],
    ];

    for (const [status, expectedTitle] of cases) {
      vi.clearAllMocks();
      repo.findTokensByCustomerIds.mockResolvedValue([]);
      repo.getPreferences.mockResolvedValue({ notifyOrderUpdates: true, notifyPromotions: true });
      (prisma.notification.create as ReturnType<typeof vi.fn>).mockResolvedValue({ id: "n1" });

      await notificationsService.sendOrderStatusToCustomer(SHOP_ID, CUSTOMER_ID, ORDER_ID, status);

      expect(prisma.notification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ title: expectedTitle }),
        }),
      );
    }
  });

  it("respects notifyOrderUpdates=false and skips push notification", async () => {
    const { sendPushNotification } = await import("../../services/firebase-admin.js");
    repo.getPreferences.mockResolvedValue({ notifyOrderUpdates: false, notifyPromotions: true });
    repo.findTokensByCustomerIds.mockResolvedValue([{ token: "fcm-abc" }]);

    await notificationsService.sendOrderStatusToCustomer(SHOP_ID, CUSTOMER_ID, ORDER_ID, "accepted");

    // Push skipped when customer opted out
    expect(sendPushNotification).not.toHaveBeenCalled();
  });
});
