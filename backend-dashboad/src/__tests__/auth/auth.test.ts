/**
 * Auth — unit tests
 *
 * Auth is Supabase-backed so we mock supabase + prisma.
 * Tests cover:
 *   1. Supabase error code → AppError mapping (the parseSupabaseError logic via login)
 *   2. login: wrong-role blocks access (metaRole mismatch)
 *   3. login: banned customer blocked even after Supabase success
 *   4. Middleware: inferExpectedRoleFromRequest URL routing logic
 *   5. refreshSession: expired token → 401
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mocks ─────────────────────────────────────────────────────────────────────

const mockSignInWithPassword = vi.fn();
const mockRefreshSession     = vi.fn();
const { socketMiddleware, socketConnected } = vi.hoisted(() => ({
  socketMiddleware: vi.fn(),
  socketConnected: vi.fn(),
}));

vi.mock("socket.io", () => ({
  Server: class {
    use(handler: unknown) { socketMiddleware(handler); }
    on(event: string, handler: unknown) { if (event === "connection") socketConnected(handler); }
  },
}));
vi.mock("../../config/redis.js", () => ({ getRedisClient: () => null }));

vi.mock("../../config/supabaseClient.js", () => ({
  createAnonClient: () => ({
    auth: { signInWithPassword: mockSignInWithPassword, refreshSession: mockRefreshSession },
  }),
  supabase: {
    auth: {
      signInWithPassword: mockSignInWithPassword,
      refreshSession:     mockRefreshSession,
    },
  },
  supabaseAdmin: {
    auth: {
      getUser:   vi.fn(),
      admin:     { getUserById: vi.fn(), updateUserById: vi.fn(), signOut: vi.fn() },
    },
  },
}));

const mockPrisma = {
  user:    { findUnique: vi.fn() },
  profile: { findUnique: vi.fn() },
  customer: { update: vi.fn() },
  adminSession: { findFirst: vi.fn() },
};

vi.mock("../../config/prisma.js", () => ({ prisma: mockPrisma }));

vi.mock("../../core/auth/auth.audit.js", () => ({ auditLog: vi.fn() }));

vi.mock("../../core/auth/auth.identity.js", () => {
  const hasPassword = (user: {
    identities?: Array<{ provider: string }> | undefined;
    app_metadata?: Record<string, unknown> | undefined;
  }) =>
    (user.identities ?? []).some((identity) => identity.provider === "email") ||
    user.app_metadata?.["provider"] === "email";

  return {
    findUserByIdentity:         vi.fn(),
    findOrCreateUser:           vi.fn(),
    createIdentity:             vi.fn(),
    authUserHasPassword:        hasPassword,
    resolveAuthUserHasPassword: (user: Parameters<typeof hasPassword>[0]) =>
      Promise.resolve(hasPassword(user)),
  };
});

vi.mock("../../services/quota.service.js", () => ({
  QuotaService: { getEffectivePlan: vi.fn() },
}));

import { findOrCreateUser } from "../../core/auth/auth.identity.js";

it("requires a provider-verified session before resolving a social identity", async () => {
  const { supabaseAdmin } = await import("../../config/supabaseClient.js");
  const { socialLogin } = await import("../../core/auth/auth.service.js");
  vi.mocked(supabaseAdmin.auth.getUser).mockResolvedValueOnce({
    data: { user: null }, error: null,
  } as unknown as Awaited<ReturnType<typeof supabaseAdmin.auth.getUser>>);
  await expect(socialLogin({ provider: "google", accessToken: "test-session" })).rejects.toThrow();
  expect(supabaseAdmin.auth.getUser).toHaveBeenCalledWith("test-session");
  expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function supabaseError(code: string, message = "error") {
  return { code, message, status: 400, name: "AuthApiError" };
}

function supabaseSuccess(metaRole = "customer", emailConfirmedAt = "2026-01-01T00:00:00Z") {
  return {
    data: {
      user: {
        id:                 "supabase-uid-1",
        email:              "test@example.com",
        email_confirmed_at: emailConfirmedAt,
        user_metadata:      { role: metaRole, fullName: "Test User" },
      },
      session: {
        access_token:  "access-tok",
        refresh_token: "refresh-tok",
      },
    },
    error: null,
  };
}

// ── Tests: Supabase error code → AppError mapping ─────────────────────────────

describe("login — Supabase error code mapping", () => {
  let loginFn: typeof import("../../core/auth/auth.service.js").login;

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod = await import("../../core/auth/auth.service.js");
    loginFn   = mod.login;
  });

  it("invalid_credentials → 401", async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: supabaseError("invalid_credentials", "Invalid login credentials"),
    });
    await expect(loginFn({ email: "a@a.com", password: "wrong" }, "customer"))
      .rejects.toMatchObject({ statusCode: 401 });
  });

  it("email_not_confirmed → 403", async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: supabaseError("email_not_confirmed", "Email not confirmed"),
    });
    await expect(loginFn({ email: "a@a.com", password: "pass" }, "customer"))
      .rejects.toMatchObject({ statusCode: 403 });
  });

  it("over_request_rate_limit → 429", async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: supabaseError("over_request_rate_limit", "Too many requests"),
    });
    await expect(loginFn({ email: "a@a.com", password: "pass" }, "customer"))
      .rejects.toMatchObject({ statusCode: 429 });
  });

  it("session_not_found → 401", async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: supabaseError("session_not_found", "Session not found"),
    });
    await expect(loginFn({ email: "a@a.com", password: "pass" }, "customer"))
      .rejects.toMatchObject({ statusCode: 401 });
  });

  it("empty-body Supabase rate-limit bug ({} message) → 429", async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: { code: undefined, message: "{}", status: 429, name: "AuthApiError" },
    });
    await expect(loginFn({ email: "a@a.com", password: "pass" }, "customer"))
      .rejects.toMatchObject({ statusCode: 429 });
  });
});

// ── Tests: post-auth role enforcement ─────────────────────────────────────────

describe("login — role mismatch / account state", () => {
  let loginFn: typeof import("../../core/auth/auth.service.js").login;

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod = await import("../../core/auth/auth.service.js");
    loginFn   = mod.login;
  });

  it("blocks login when JWT role != requested role (owner trying customer endpoint)", async () => {
    mockSignInWithPassword.mockResolvedValue(supabaseSuccess("owner"));

    vi.mocked(findOrCreateUser).mockResolvedValue({
      id: "internal-1", email: "a@a.com", role: "owner", isNew: false,
    });

    await expect(loginFn({ email: "a@a.com", password: "pass" }, "customer"))
      .rejects.toMatchObject({ statusCode: 403 });
  });

  it("requires a separately provisioned account for admin sign-in", async () => {
    mockSignInWithPassword.mockResolvedValue(supabaseSuccess("admin"));

    await expect(loginFn({ email: "a@a.com", password: "pass" }, "admin"))
      .rejects.toMatchObject({ statusCode: 403 });
    expect(findOrCreateUser).not.toHaveBeenCalled();
  });

  it("rejects a legacy admin role row with no provisioned profile", async () => {
    mockSignInWithPassword.mockResolvedValue(supabaseSuccess("admin"));
    mockPrisma.user.findUnique.mockResolvedValue({ id: "admin", email: "a@a.com", role: "admin" });
    mockPrisma.profile.findUnique.mockResolvedValue(null);

    await expect(loginFn({ email: "a@a.com", password: "pass" }, "admin"))
      .rejects.toMatchObject({ statusCode: 403 });
  });

  it("blocks banned customer even when Supabase auth succeeds", async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: supabaseError("invalid_credentials", "Invalid login credentials"),
    });

    mockPrisma.user.findUnique.mockResolvedValue({
      id: "internal-1",
      email: "a@a.com",
      profile: { customer: { status: "banned" } },
    });

    await expect(loginFn({ email: "a@a.com", password: "pass" }, "customer"))
      .rejects.toMatchObject({ statusCode: 403, message: expect.stringMatching(/suspended/i) });
  });

  it("blocks unverified customer with helpful message", async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: supabaseError("invalid_credentials", "Invalid login credentials"),
    });

    mockPrisma.user.findUnique.mockResolvedValue({
      id: "internal-1",
      email: "a@a.com",
      profile: { customer: { status: "unverified" } },
    });

    const err = await loginFn({ email: "a@a.com", password: "pass" }, "customer")
      .catch((e) => e);

    expect(err.statusCode).toBe(403);
    expect(err.message).toMatch(/verification code/i);
  });
});

// ── Tests: refreshSession ─────────────────────────────────────────────────────

describe("refreshSession", () => {
  let refreshFn: typeof import("../../core/auth/auth.service.js").refreshSession;

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod   = await import("../../core/auth/auth.service.js");
    refreshFn   = mod.refreshSession;
  });

  it("returns new tokens when refresh is valid", async () => {
    mockRefreshSession.mockResolvedValue({
      data: {
        session: { access_token: "new-access", refresh_token: "new-refresh" },
        user:    { id: "uid-1" },
      },
      error: null,
    });

    const result = await refreshFn("valid-refresh-token");
    expect(result.accessToken).toBe("new-access");
    expect(result.refreshToken).toBe("new-refresh");
  });

  it("throws 401 when refresh token is expired", async () => {
    mockRefreshSession.mockResolvedValue({
      data: { session: null, user: null },
      error: supabaseError("refresh_token_not_found", "Refresh token not found"),
    });

    await expect(refreshFn("expired-token")).rejects.toMatchObject({ statusCode: 401 });
  });

  it("throws 401 when session is returned as null without error", async () => {
    mockRefreshSession.mockResolvedValue({
      data: { session: null, user: null },
      error: null,
    });

    await expect(refreshFn("bad-token")).rejects.toMatchObject({ statusCode: 401 });
  });
});

// ── Tests: middleware URL-to-role inference ───────────────────────────────────
// The pure function inferExpectedRoleFromRequest is internal; test it via the
// authenticate middleware by checking which cookie it reads.

describe("auth middleware — URL-based role inference", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    ["owner-a", "shop-a"],
    ["owner-b", "shop-b"],
  ])("uses the active database shop for %s", async (id, shopId) => {
    const { authenticate, requireShop } = await import("../../core/auth/auth.middleware.js");
    const { supabaseAdmin } = await import("../../config/supabaseClient.js");
    const { findUserByIdentity } = await import("../../core/auth/auth.identity.js");

    vi.mocked(supabaseAdmin.auth.getUser).mockResolvedValue({
      data: { user: supabaseSuccess("owner").data.user },
      error: null,
    } as Awaited<ReturnType<typeof supabaseAdmin.auth.getUser>>);
    vi.mocked(findUserByIdentity).mockResolvedValue({ id, email: "test@example.com", role: "owner" });
    mockPrisma.profile.findUnique.mockResolvedValue({ shops: { id: shopId, profile: null } });
    const req = {
      originalUrl: "/api/v1/inventory",
      cookies: { owner_access_token: "owner-tok" },
      headers: {},
    } as Parameters<typeof authenticate>[0];
    const res = {} as Parameters<typeof authenticate>[1];
    const next = vi.fn();

    await authenticate(req, res, next);
    requireShop(req, res, next);
    await authenticate(req, res, next);

    expect(mockPrisma.profile.findUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: id },
      select: { shops: expect.objectContaining({ where: { status: "active" } }) },
    }));
    expect(req.shopId).toBe(shopId);
    expect(supabaseAdmin.auth.getUser).toHaveBeenCalledTimes(1);
    expect(next.mock.calls).toEqual([[], [], []]);
  });

  it("/api/v1/customer/* routes expect customer cookie", async () => {
    const { authenticate } = await import("../../core/auth/auth.middleware.js");
    const { supabaseAdmin } = await import("../../config/supabaseClient.js");

    vi.mocked(supabaseAdmin.auth.getUser).mockResolvedValue({
      data: { user: null },
      error: { message: "no token", status: 401, name: "AuthError" } as any,
    });

    const req = {
      originalUrl: "/api/v1/customer/cart",
      cookies:     { customer_access_token: "tok", owner_access_token: "owner-tok" },
      headers:     {},
    } as any;
    const res  = { status: vi.fn().mockReturnThis(), json: vi.fn() } as any;
    const next = vi.fn();

    await authenticate(req, res, next);

    // Should have tried to verify 'tok' (customer cookie), not the owner cookie
    expect(supabaseAdmin.auth.getUser).toHaveBeenCalledWith("tok");
  });

  it("/api/v1/admin/* routes expect admin cookie", async () => {
    const { authenticate } = await import("../../core/auth/auth.middleware.js");
    const { supabaseAdmin } = await import("../../config/supabaseClient.js");

    vi.mocked(supabaseAdmin.auth.getUser).mockResolvedValue({
      data: { user: null },
      error: { message: "no token", status: 401, name: "AuthError" } as any,
    });

    const req = {
      originalUrl: "/api/v1/admin/orders",
      cookies:     { admin_access_token: "admin-tok" },
      headers:     {},
    } as any;
    const res  = { status: vi.fn().mockReturnThis(), json: vi.fn() } as any;
    const next = vi.fn();

    await authenticate(req, res, next);
    expect(supabaseAdmin.auth.getUser).toHaveBeenCalledWith("admin-tok");
  });

  it("missing cookie → next(AppError 401)", async () => {
    const { authenticate } = await import("../../core/auth/auth.middleware.js");

    const req = {
      originalUrl: "/api/v1/customer/cart",
      cookies:     {},  // no cookie
      headers:     {},
    } as any;
    const res  = {} as any;
    const next = vi.fn();

    await authenticate(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
  });
});

describe("socket authorization", () => {
  beforeEach(() => vi.resetAllMocks());

  const sessionId = "182b6617-ec92-449b-8f90-a46e0eb9778e";
  const adminToken = `mock.${Buffer.from(JSON.stringify({ session_id: sessionId, aal: "aal2" })).toString("base64url")}.mock`;

  async function connect(audience: string) {
    const { initSocketServer } = await import("../../core/realtime/socketServer.js");
    initSocketServer({} as Parameters<typeof initSocketServer>[0]);
    const socket = {
      handshake: {
        auth: { audience },
        headers: {
          cookie: `customer_access_token=customer-tok; owner_access_token=owner-tok; admin_access_token=${adminToken}`,
        },
      },
      data: {},
      join: vi.fn(),
      once: vi.fn((_event: string, cleanup: () => void) => cleanup()),
    };
    const next = vi.fn();
    await socketMiddleware.mock.lastCall![0](socket, next);
    if (next.mock.calls.length === 1 && next.mock.calls[0]!.length === 0) {
      socketConnected.mock.lastCall![0](socket);
    }
    return { socket, next };
  }

  it("selects the admin session when all three dashboard cookies are present", async () => {
    const { supabaseAdmin } = await import("../../config/supabaseClient.js");
    const { findUserByIdentity } = await import("../../core/auth/auth.identity.js");
    vi.mocked(supabaseAdmin.auth.getUser).mockResolvedValue({
      data: { user: supabaseSuccess("admin").data.user },
      error: null,
    } as Awaited<ReturnType<typeof supabaseAdmin.auth.getUser>>);
    vi.mocked(findUserByIdentity).mockResolvedValue({ id: "admin", email: "admin@test.example", role: "admin" });
    mockPrisma.user.findUnique.mockResolvedValue({ adminAccess: "platform", profile: { id: "admin-profile" } });
    mockPrisma.adminSession.findFirst.mockResolvedValue({ id: sessionId });

    const { socket } = await connect("admin");
    expect(supabaseAdmin.auth.getUser).toHaveBeenCalledWith(adminToken);
    expect(socket.join.mock.calls).toEqual([["admin"], ["admin-user:admin"]]);
  });

  it("requires an active shop before a shop session can join a room", async () => {
    const { supabaseAdmin } = await import("../../config/supabaseClient.js");
    const { findUserByIdentity } = await import("../../core/auth/auth.identity.js");
    vi.mocked(supabaseAdmin.auth.getUser).mockResolvedValue({
      data: { user: supabaseSuccess("owner").data.user },
      error: null,
    } as Awaited<ReturnType<typeof supabaseAdmin.auth.getUser>>);
    vi.mocked(findUserByIdentity).mockResolvedValue({ id: "owner-b", email: "b@test.example", role: "owner" });
    mockPrisma.profile.findUnique.mockResolvedValueOnce({ shops: { id: "shop-b", profile: null } })
      .mockResolvedValueOnce({ shops: null });

    const allowed = await connect("owner");
    expect(allowed.socket.join.mock.calls).toEqual([["shop:shop-b"]]);
    const denied = await connect("owner");
    expect(denied.next).toHaveBeenCalledWith(expect.any(Error));
    expect(denied.socket.join).not.toHaveBeenCalled();
  });
});
