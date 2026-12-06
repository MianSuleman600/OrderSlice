import { describe, it, expect, vi, beforeEach } from "vitest";

const txMocks = vi.hoisted(() => ({
  profile: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  user: { update: vi.fn() },
  userIdentity: { deleteMany: vi.fn() },
  guestCustomerSession: { deleteMany: vi.fn() },
  order: { updateMany: vi.fn() },
  customerAddress: { deleteMany: vi.fn() },
  savedShop: { deleteMany: vi.fn() },
  cart: { deleteMany: vi.fn() },
  deviceToken: { deleteMany: vi.fn() },
  customer: { update: vi.fn() },
}));

vi.mock("../../config/prisma.js", () => ({
  prisma: {
    $transaction: vi.fn((cb: (tx: typeof txMocks) => unknown) => cb(txMocks)),
  },
}));

vi.mock("../../features/Upload/media.attach.js", () => ({
  attachAsset: vi.fn(),
  assertUnchangedImageUrl: vi.fn(),
  lockMediaTarget: vi.fn(),
  scheduleRelease: vi.fn().mockResolvedValue(undefined),
}));

import { deleteCustomerAccount } from "../../customer/users/users.service.js";
import { scheduleRelease } from "../../features/Upload/media.attach.js";

describe("deleteCustomerAccount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    txMocks.profile.findUnique.mockResolvedValue({
      id: "prof-1",
      avatarAssetId: "asset-avatar-1",
      customer: { id: "cust-1" },
    });
  });

  it("anonymizes user/profile/orders while deleting addresses, saved shops, cart, and sessions", async () => {
    const result = await deleteCustomerAccount("user-1", "cust-1");

    expect(result).toEqual({ deleted: true });
    expect(txMocks.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "user-1" },
        data: expect.objectContaining({
          email: "deleted+user-1@deleted.orderslice.invalid",
        }),
      }),
    );
    expect(txMocks.profile.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-1" },
        data: { fullName: "Deleted User", phone: null, avatarUrl: null, avatarAssetId: null },
      }),
    );
    expect(txMocks.order.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { customerId: "cust-1" },
        data: expect.objectContaining({
          recipientName: "Deleted User",
          recipientPhone: null,
          checkoutPhone: null,
          deliveryAddressText: "Deleted address",
          addressId: null,
        }),
      }),
    );
    expect(txMocks.customerAddress.deleteMany).toHaveBeenCalledWith({ where: { customerId: "cust-1" } });
    expect(txMocks.savedShop.deleteMany).toHaveBeenCalledWith({ where: { customerId: "cust-1" } });
    expect(txMocks.cart.deleteMany).toHaveBeenCalledWith({ where: { customerId: "cust-1" } });
    expect(txMocks.userIdentity.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1" } });
    expect(scheduleRelease).toHaveBeenCalledWith("asset-avatar-1");
  });

  it("throws 404 when profile is missing", async () => {
    txMocks.profile.findUnique.mockResolvedValue(null);
    await expect(deleteCustomerAccount("missing-user", undefined)).rejects.toMatchObject({ statusCode: 404 });
  });
});
