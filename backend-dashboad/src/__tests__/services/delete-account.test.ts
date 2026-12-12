import { describe, it, expect, vi, beforeEach } from "vitest";

const txMocks = vi.hoisted(() => ({
  profile: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  user: { update: vi.fn() },
  guestCustomerSession: { deleteMany: vi.fn() },
  order: { updateMany: vi.fn() },
  customerAddress: { deleteMany: vi.fn() },
  savedShop: { deleteMany: vi.fn() },
  cart: { deleteMany: vi.fn() },
  deviceToken: { deleteMany: vi.fn() },
  customer: { update: vi.fn() },
}));

const prismaMocks = vi.hoisted(() => ({
  customer: { update: vi.fn() },
  profile: { findUnique: vi.fn() },
  userIdentity: { deleteMany: vi.fn() },
}));

const authMocks = vi.hoisted(() => ({
  findSupabaseAuthUser: vi.fn(),
  createAnonClient: vi.fn(),
  deleteUser: vi.fn(),
}));

const verifierMocks = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("../../config/prisma.js", () => ({
  prisma: {
    $transaction: vi.fn((cb: (tx: typeof txMocks) => unknown) => cb(txMocks)),
    customer: prismaMocks.customer,
    profile: prismaMocks.profile,
    userIdentity: prismaMocks.userIdentity,
  },
}));

vi.mock("../../config/supabaseClient.js", () => ({
  supabase: {},
  supabaseAdmin: { auth: { admin: { deleteUser: authMocks.deleteUser } } },
  createAnonClient: authMocks.createAnonClient,
}));

vi.mock("../../core/auth/auth.identity.js", () => ({
  findSupabaseAuthUser: authMocks.findSupabaseAuthUser,
  resolveAuthUserHasPassword: (user: {
    identities?: Array<{ provider: string }> | undefined;
    app_metadata?: Record<string, unknown> | undefined;
  }) =>
    Promise.resolve(
      (user.identities ?? []).some((identity) => identity.provider === "email") ||
        user.app_metadata?.["provider"] === "email",
    ),
}));

vi.mock("../../core/auth/auth.audit.js", () => ({
  auditLog: vi.fn(),
}));

vi.mock("../../lib/logger.js", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock("../../features/Upload/media.attach.js", () => ({
  attachAsset: vi.fn(),
  assertUnchangedImageUrl: vi.fn(),
  lockMediaTarget: vi.fn(),
  scheduleRelease: vi.fn().mockResolvedValue(undefined),
}));

import { deleteCustomerAccount, completeAccountDeletion } from "../../customer/users/users.service.js";
import { scheduleRelease } from "../../features/Upload/media.attach.js";

const passwordAccount = {
  id: "uid-1",
  email: "customer@example.com",
  identities: [{ provider: "email" }],
  app_metadata: { provider: "email" },
};

const googleAccount = {
  id: "uid-google",
  email: "google@example.com",
  identities: [{ provider: "google" }],
  app_metadata: { provider: "google" },
};

/** Unsigned JWT with an `amr` sign-in timestamp (seconds). */
function tokenSignedIn(secondsAgo: number): string {
  const encode = (value: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const timestamp = Math.floor(Date.now() / 1_000) - secondsAgo;
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    amr: [{ method: "oauth", timestamp }],
  })}.signature`;
}

const freshGoogleToken = tokenSignedIn(60);
const staleGoogleToken = tokenSignedIn(60 * 60);

describe("deleteCustomerAccount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    txMocks.profile.findUnique.mockResolvedValue({
      id: "prof-1",
      avatarAssetId: "asset-avatar-1",
      customer: { id: "cust-1" },
    });
    prismaMocks.customer.update.mockResolvedValue({ id: "cust-1" });
    prismaMocks.profile.findUnique.mockResolvedValue({ customer: { id: "cust-1" } });
    authMocks.findSupabaseAuthUser.mockResolvedValue(passwordAccount);
    authMocks.createAnonClient.mockReturnValue({ auth: verifierMocks });
    verifierMocks.signInWithPassword.mockResolvedValue({ error: null });
    verifierMocks.signOut.mockResolvedValue({ error: null });
    authMocks.deleteUser.mockResolvedValue({ error: null });
    prismaMocks.userIdentity.deleteMany.mockResolvedValue({ count: 1 });
  });

  it("marks pending, deletes the auth user, then anonymizes — in that order", async () => {
    const result = await deleteCustomerAccount("user-1", "cust-1", {
      password: "Secret@123",
      confirm:  "DELETE",
    });

    expect(result).toEqual({ deleted: true });
    expect(verifierMocks.signInWithPassword).toHaveBeenCalledWith({
      email:    "customer@example.com",
      password: "Secret@123",
    });
    expect(verifierMocks.signOut).toHaveBeenCalled();

    // Step 1: status guard so login is blocked even if a later step fails.
    expect(prismaMocks.customer.update).toHaveBeenCalledWith({
      where: { id: "cust-1" },
      data:  { status: "pending_deletion" },
    });

    // Step 2: Auth user deleted with the Supabase UID, not the internal id.
    expect(authMocks.deleteUser).toHaveBeenCalledWith("uid-1");

    // Step 3: anonymization.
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
    expect(txMocks.customer.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "cust-1" },
        data: expect.objectContaining({ status: "deleted" }),
      }),
    );

    expect(prismaMocks.userIdentity.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1" } });
    expect(scheduleRelease).toHaveBeenCalledWith("asset-avatar-1");

    const pendingOrder  = prismaMocks.customer.update.mock.invocationCallOrder[0]!;
    const authOrder     = authMocks.deleteUser.mock.invocationCallOrder[0]!;
    const anonymizeOrder = txMocks.user.update.mock.invocationCallOrder[0]!;
    expect(pendingOrder).toBeLessThan(authOrder);
    expect(authOrder).toBeLessThan(anonymizeOrder);
  });

  it("rejects a wrong password and leaves the account intact", async () => {
    verifierMocks.signInWithPassword.mockResolvedValue({ error: { message: "Invalid login credentials" } });

    await expect(
      deleteCustomerAccount("user-1", "cust-1", { password: "wrong", confirm: "DELETE" }),
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(prismaMocks.customer.update).not.toHaveBeenCalled();
    expect(authMocks.deleteUser).not.toHaveBeenCalled();
    expect(txMocks.user.update).not.toHaveBeenCalled();
  });

  it("requires the typed DELETE confirmation", async () => {
    await expect(
      deleteCustomerAccount("user-1", "cust-1", { password: "Secret@123", confirm: "delete me" }),
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(verifierMocks.signInWithPassword).not.toHaveBeenCalled();
    expect(authMocks.deleteUser).not.toHaveBeenCalled();
  });

  it("lets an OAuth-only account delete after a recent sign-in", async () => {
    authMocks.findSupabaseAuthUser.mockResolvedValue(googleAccount);

    await expect(
      deleteCustomerAccount("user-2", "cust-2", { confirm: "DELETE" }, freshGoogleToken),
    ).resolves.toEqual({ deleted: true });

    expect(verifierMocks.signInWithPassword).not.toHaveBeenCalled();
    expect(authMocks.deleteUser).toHaveBeenCalledWith("uid-google");
  });

  it("blocks OAuth-only deletion when the token's amr sign-in is older than 10 minutes", async () => {
    authMocks.findSupabaseAuthUser.mockResolvedValue(googleAccount);

    await expect(
      deleteCustomerAccount("user-2", "cust-2", { confirm: "DELETE" }, staleGoogleToken),
    ).rejects.toMatchObject({ statusCode: 403 });

    expect(prismaMocks.customer.update).not.toHaveBeenCalled();
    expect(authMocks.deleteUser).not.toHaveBeenCalled();
    expect(txMocks.user.update).not.toHaveBeenCalled();
  });

  it("blocks OAuth-only deletion when no access token is available", async () => {
    authMocks.findSupabaseAuthUser.mockResolvedValue(googleAccount);

    await expect(
      deleteCustomerAccount("user-2", "cust-2", { confirm: "DELETE" }),
    ).rejects.toMatchObject({ statusCode: 403 });

    expect(authMocks.deleteUser).not.toHaveBeenCalled();
  });

  it("keeps identity rows when Supabase deletion fails so the user can retry", async () => {
    authMocks.deleteUser.mockResolvedValue({ error: { message: "network" } });

    await expect(
      deleteCustomerAccount("user-1", "cust-1", { password: "Secret@123", confirm: "DELETE" }),
    ).rejects.toMatchObject({ statusCode: 502 });

    // Account is parked in pending_deletion for the retry job; data untouched.
    expect(prismaMocks.customer.update).toHaveBeenCalledWith({
      where: { id: "cust-1" },
      data:  { status: "pending_deletion" },
    });
    expect(txMocks.user.update).not.toHaveBeenCalled();
    expect(prismaMocks.userIdentity.deleteMany).not.toHaveBeenCalled();
  });

  it("deletes a guest account with no Supabase Auth record", async () => {
    authMocks.findSupabaseAuthUser.mockResolvedValue(null);

    await expect(
      deleteCustomerAccount("guest-user", "cust-guest", { confirm: "DELETE" }),
    ).resolves.toEqual({ deleted: true });

    expect(verifierMocks.signInWithPassword).not.toHaveBeenCalled();
    expect(authMocks.deleteUser).not.toHaveBeenCalled();
    expect(txMocks.user.update).toHaveBeenCalled();
  });

  it("throws 404 when profile is missing", async () => {
    txMocks.profile.findUnique.mockResolvedValue(null);
    await expect(
      deleteCustomerAccount("missing-user", undefined, { password: "Secret@123", confirm: "DELETE" }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("completeAccountDeletion (retry job)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    txMocks.profile.findUnique.mockResolvedValue({
      id: "prof-1",
      avatarAssetId: null,
      customer: { id: "cust-1" },
    });
    prismaMocks.customer.update.mockResolvedValue({ id: "cust-1" });
    prismaMocks.userIdentity.deleteMany.mockResolvedValue({ count: 1 });
  });

  it("finishes an account whose Auth user was already deleted", async () => {
    authMocks.findSupabaseAuthUser.mockResolvedValue(null);

    await expect(completeAccountDeletion("user-1", "cust-1")).resolves.toEqual({ deleted: true });

    expect(authMocks.deleteUser).not.toHaveBeenCalled();
    expect(txMocks.customer.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "cust-1" },
        data: expect.objectContaining({ status: "deleted" }),
      }),
    );
    expect(prismaMocks.userIdentity.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1" } });
  });

  it("retries the Auth deletion when the previous run failed there", async () => {
    authMocks.findSupabaseAuthUser.mockResolvedValue(passwordAccount);
    authMocks.deleteUser.mockResolvedValue({ error: null });

    await expect(completeAccountDeletion("user-1", "cust-1")).resolves.toEqual({ deleted: true });

    expect(authMocks.deleteUser).toHaveBeenCalledWith("uid-1");
    expect(txMocks.user.update).toHaveBeenCalled();
  });
});
