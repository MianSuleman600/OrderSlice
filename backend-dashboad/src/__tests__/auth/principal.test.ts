import { describe, it, expect, vi, beforeEach } from "vitest";

const state = vi.hoisted(() => ({
  getUser: vi.fn(),
  findUserByIdentity: vi.fn(),
  profileFindUnique: vi.fn(),
}));

vi.mock("../../config/prisma.js", () => ({
  prisma: { profile: { findUnique: state.profileFindUnique } },
}));

vi.mock("../../config/supabaseClient.js", () => ({
  supabaseAdmin: { auth: { getUser: state.getUser } },
}));

vi.mock("../../core/auth/auth.identity.js", () => ({
  findUserByIdentity: state.findUserByIdentity,
}));

vi.mock("../../core/auth/auth.audit.js", () => ({
  auditLog: vi.fn(),
}));

vi.mock("../../core/auth/guestCustomer.js", () => ({
  isGuestToken: () => false,
  resolveGuestPrincipal: vi.fn(),
}));

import { resolveAccessPrincipal } from "../../core/auth/auth.principal.js";

function tokenWith(claims: Record<string, unknown>): string {
  const encode = (value: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode(claims)}.signature`;
}

const issuedBefore = Math.floor(new Date("2026-06-01T10:00:00.000Z").getTime() / 1_000);
const issuedAfter = Math.floor(new Date("2026-06-01T10:06:00.000Z").getTime() / 1_000);

const supabaseUser = {
  id: "sup-uid",
  email: "customer@example.com",
  email_confirmed_at: "2026-05-01T10:00:00.000Z",
  user_metadata: { fullName: "Customer" },
  identities: [{ provider: "email" }],
  app_metadata: { provider: "email" },
};

const internalAccount = (overrides: Record<string, unknown> = {}) => ({
  id: "internal-1",
  email: "customer@example.com",
  role: "customer",
  passwordUpdatedAt: null,
  profile: { customer: { status: "active" } },
  ...overrides,
});

describe("resolveAccessPrincipal session guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.getUser.mockResolvedValue({ data: { user: supabaseUser }, error: null });
    state.findUserByIdentity.mockResolvedValue(internalAccount());
    state.profileFindUnique.mockResolvedValue(null);
  });

  it("returns the principal for a fresh token", async () => {
    const principal = await resolveAccessPrincipal(tokenWith({ iat: issuedAfter }), "customer");

    expect(principal).toMatchObject({ id: "internal-1", role: "customer" });
  });

  it("rejects an access token issued before the last password change", async () => {
    state.findUserByIdentity.mockResolvedValue(
      internalAccount({ passwordUpdatedAt: new Date("2026-06-01T10:05:00.000Z") }),
    );

    await expect(
      resolveAccessPrincipal(tokenWith({ iat: issuedBefore }), "customer"),
    ).rejects.toMatchObject({ statusCode: 401 });
  });

  it("accepts a token issued after the password change", async () => {
    state.findUserByIdentity.mockResolvedValue(
      internalAccount({ passwordUpdatedAt: new Date("2026-06-01T10:05:00.000Z") }),
    );

    await expect(
      resolveAccessPrincipal(tokenWith({ iat: issuedAfter }), "customer"),
    ).resolves.toMatchObject({ id: "internal-1" });
  });

  it("rejects accounts that are pending deletion", async () => {
    state.findUserByIdentity.mockResolvedValue(
      internalAccount({ profile: { customer: { status: "pending_deletion" } } }),
    );

    await expect(
      resolveAccessPrincipal(tokenWith({ iat: issuedAfter }), "customer"),
    ).rejects.toMatchObject({ statusCode: 401 });
  });

  it("rejects deleted/anonymized accounts", async () => {
    state.findUserByIdentity.mockResolvedValue(
      internalAccount({ email: "deleted+internal-1@deleted.orderslice.invalid" }),
    );

    await expect(
      resolveAccessPrincipal(tokenWith({ iat: issuedAfter }), "customer"),
    ).rejects.toMatchObject({ statusCode: 401 });
  });

  it("rejects a role mismatch with 403", async () => {
    state.findUserByIdentity.mockResolvedValue(internalAccount({ role: "owner" }));

    await expect(
      resolveAccessPrincipal(tokenWith({ iat: issuedAfter }), "customer"),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("rejects a Supabase session that is no longer valid", async () => {
    state.getUser.mockResolvedValue({ data: { user: null }, error: { message: "invalid JWT" } });

    await expect(
      resolveAccessPrincipal(tokenWith({ iat: issuedAfter }), "customer"),
    ).rejects.toMatchObject({ statusCode: 401 });
  });
});
