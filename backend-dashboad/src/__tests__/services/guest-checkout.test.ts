import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Prisma } from "../../../generated/prisma/client.js";

const { create, findSession, deleteSessions, findBlockedPhone } = vi.hoisted(() => ({
  create: vi.fn(), findSession: vi.fn(), deleteSessions: vi.fn(), findBlockedPhone: vi.fn(),
}));
vi.mock("../../config/prisma.js", () => ({ prisma: {
  user: { create }, guestCustomerSession: { findUnique: findSession, deleteMany: deleteSessions },
  blockedPhone: { findUnique: findBlockedPhone },
} }));

import { createGuestSession, guestCheckoutSchema, resolveGuestPrincipal, revokeGuestSession } from "../../core/auth/guestCustomer.js";
import { resolveAccessPrincipal } from "../../core/auth/auth.principal.js";
import { inspectCheckout, isDeliveryCash } from "../../customer/orders/checkoutProtection.js";

beforeEach(() => vi.resetAllMocks());

describe("guest checkout identity", () => {
  it("creates separate accounts for the same unverified phone and stores token digests only", async () => {
    create.mockResolvedValueOnce({ id: "guest-a", profile: { customer: { id: "customer-a" } } });
    create.mockResolvedValueOnce({ id: "guest-b", profile: { customer: { id: "customer-b" } } });
    const details = guestCheckoutSchema.parse({ fullName: " Test Customer ", phone: "0300-1234567" });
    const a = await createGuestSession(details);
    const b = await createGuestSession(details);
    expect(a.user).toMatchObject({ email: null, emailVerified: false, isGuest: true, phone: "+923001234567" });
    expect(a.user.id).not.toEqual(b.user.id);
    expect(a.token).not.toEqual(b.token);
    expect(create.mock.calls[0]?.[0].data.guestSession.create.tokenDigest).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(create.mock.calls)).not.toContain(a.token);
    await expect(resolveAccessPrincipal(a.token, "owner")).rejects.toMatchObject({ statusCode: 401 });
    expect(findSession).not.toHaveBeenCalled();
  });

  it("resolves only a live active customer session and revokes by digest", async () => {
    create.mockResolvedValue({ id: "guest-a", profile: { customer: { id: "customer-a" } } });
    const { token } = await createGuestSession({ fullName: "Test Guest", phone: "+923001234567" });
    const row = {
      expiresAt: new Date(Date.now() + 60_000),
      user: { id: "guest-a", role: "customer", profile: { customer: { id: "customer-a", status: "active" } } },
    };
    findSession.mockResolvedValueOnce(row).mockResolvedValueOnce({ ...row, expiresAt: new Date(0) });
    await expect(resolveGuestPrincipal(token)).resolves.toMatchObject({ customerId: "customer-a", isGuest: true });
    await expect(resolveGuestPrincipal(token)).rejects.toMatchObject({ statusCode: 401 });
    await revokeGuestSession(token);
    expect(deleteSessions).toHaveBeenCalledWith(findSession.mock.calls[0]?.[0] && { where: findSession.mock.calls[0][0].where });
  });

  it("refuses to start a guest session for a blocked phone number", async () => {
    findBlockedPhone.mockResolvedValueOnce({ id: "blocked-1" });
    await expect(
      createGuestSession({ fullName: "Blocked Guest", phone: "+923001234567" }),
    ).rejects.toMatchObject({ statusCode: 403, code: "PHONE_BLOCKED" });
    expect(findBlockedPhone).toHaveBeenCalledWith({
      where: { phone: "+923001234567" },
      select: { id: true },
    });
    expect(create).not.toHaveBeenCalled();
  });
});

describe("cash delivery policy", () => {
  const phone = "+923001234567";
  function transaction() {
    const findFirst = vi.fn();
    const groupBy = vi.fn().mockResolvedValue([]);
    const lock = vi.fn();
    return { tx: { $executeRaw: lock, order: { findFirst, groupBy } } as unknown as Prisma.TransactionClient, groupBy, findFirst, lock };
  }

  it("checks active orders using the phone across accounts, then flags the first order", async () => {
    const { tx, groupBy, findFirst, lock } = transaction();
    findFirst.mockResolvedValueOnce(null);
    await expect(inspectCheckout(tx, "customer-b", phone, true)).resolves.toBe(true);
    expect(lock).toHaveBeenCalledTimes(2);
    expect(groupBy.mock.calls[0]?.[0].where).toMatchObject({ checkoutPhone: phone, paymentType: "cash" });
    expect(groupBy.mock.calls[1]?.[0].where).toMatchObject({ customerId: "customer-b", paymentType: "cash" });
    expect(findFirst.mock.calls[0]?.[0].where).toEqual({ customerId: "customer-b" });
  });

  it("rejects a second active delivery or a number with two cancelled deliveries", async () => {
    const { tx, groupBy } = transaction();
    groupBy.mockResolvedValue([{ status: "new", _count: { _all: 1 } }]);
    await expect(inspectCheckout(tx, "customer-b", phone, true)).rejects.toMatchObject({ code: "COD_ALREADY_ACTIVE" });
    groupBy.mockResolvedValue([{ status: "cancelled", _count: { _all: 2 } }]);
    await expect(inspectCheckout(tx, "customer-b", phone, true)).rejects.toMatchObject({ code: "COD_DISABLED" });
    expect(isDeliveryCash("delivery", "easypaisa")).toBe(false);
    expect(isDeliveryCash("dine_in", "cash")).toBe(false);
  });
});
