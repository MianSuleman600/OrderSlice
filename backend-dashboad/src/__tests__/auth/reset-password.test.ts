import { describe, it, expect, vi, beforeEach } from "vitest";

const state = vi.hoisted(() => ({
  getUser:            vi.fn(),
  updateUserById:     vi.fn(),
  findUserByIdentity: vi.fn(),
  userFindUnique:     vi.fn(),
  userUpdate:         vi.fn(),
  auditLog:           vi.fn(),
}));

vi.mock("../../config/prisma.js", () => ({
  prisma: {
    user: {
      update:     state.userUpdate,
      findUnique: state.userFindUnique,
    },
    $queryRawUnsafe: vi.fn(),
  },
}));

vi.mock("../../config/supabaseClient.js", () => ({
  supabase: {},
  createAnonClient: vi.fn(),
  supabaseAdmin: {
    auth: {
      getUser: state.getUser,
      admin: {
        updateUserById: state.updateUserById,
        getUserById:    vi.fn(),
        signOut:        vi.fn(),
      },
    },
  },
}));

vi.mock("../../core/auth/auth.identity.js", () => ({
  findUserByIdentity:         state.findUserByIdentity,
  findOrCreateUser:           vi.fn(),
  createIdentity:             vi.fn(),
  findSupabaseAuthUser:       vi.fn(),
  authUserHasPassword:        () => true,
  resolveAuthUserHasPassword: async () => true,
}));

vi.mock("../../core/auth/auth.audit.js", () => ({ auditLog: state.auditLog }));

vi.mock("../../core/auth/auth.principal.js", () => ({
  findSupabaseAccount: vi.fn(),
}));

vi.mock("../../features/Upload/media.view.js", () => ({
  describeImage: vi.fn(),
}));

vi.mock("../../services/quota.service.js", () => ({
  QuotaService: class {},
}));

import { resetPassword } from "../../core/auth/auth.service.js";

function tokenWithAmr(method: string, timestamp = Math.floor(Date.now() / 1_000)): string {
  const encode = (value: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub: "supabase-uid-1",
    amr: [{ method, timestamp }],
  })}.signature`;
}

const recoveryToken = tokenWithAmr("recovery");

describe("resetPassword", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.getUser.mockResolvedValue({
      data: { user: { id: "supabase-uid-1", email: "customer@example.com" } },
      error: null,
    });
    state.updateUserById.mockResolvedValue({ data: {}, error: null });
    state.findUserByIdentity.mockResolvedValue({ id: "internal-1" });
    state.userFindUnique.mockResolvedValue({ id: "supabase-uid-1" });
    state.userUpdate.mockResolvedValue({});
  });

  it("stamps passwordUpdatedAt on the linked internal user", async () => {
    await resetPassword({ accessToken: recoveryToken, newPassword: "NewPass@123" });

    expect(state.updateUserById).toHaveBeenCalledWith("supabase-uid-1", {
      password: "NewPass@123",
    });
    expect(state.userUpdate).toHaveBeenCalledWith({
      where: { id: "internal-1" },
      data:  { passwordUpdatedAt: expect.any(Date) },
    });
  });

  it("falls back to User.id === UID for legacy accounts without an identity row", async () => {
    state.findUserByIdentity.mockResolvedValue(null);
    state.userFindUnique.mockResolvedValue({ id: "supabase-uid-1" });

    await resetPassword({ accessToken: recoveryToken, newPassword: "NewPass@123" });

    expect(state.userUpdate).toHaveBeenCalledWith({
      where: { id: "supabase-uid-1" },
      data:  { passwordUpdatedAt: expect.any(Date) },
    });
  });

  it("rejects a normal session token without the recovery amr", async () => {
    await expect(
      resetPassword({ accessToken: tokenWithAmr("password"), newPassword: "NewPass@123" }),
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(state.updateUserById).not.toHaveBeenCalled();
    expect(state.userUpdate).not.toHaveBeenCalled();
  });

  it("does not stamp anything when the Supabase update fails", async () => {
    state.updateUserById.mockResolvedValue({
      data:  {},
      error: { message: "Password should be stronger", code: "weak_password" },
    });

    await expect(
      resetPassword({ accessToken: recoveryToken, newPassword: "weak" }),
    ).rejects.toBeInstanceOf(Error);

    expect(state.userUpdate).not.toHaveBeenCalled();
  });
});
