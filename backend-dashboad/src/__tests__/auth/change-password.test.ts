import { describe, it, expect, vi, beforeEach } from "vitest";

const state = vi.hoisted(() => ({
  findSupabaseAuthUser:   vi.fn(),
  updateUserById:         vi.fn(),
  adminSignOut:           vi.fn(),
  getUserById:            vi.fn(),
  createAnonClient:       vi.fn(),
  verifierSignIn:         vi.fn(),
  verifierSignOut:        vi.fn(),
  auditLog:               vi.fn(),
  userUpdate:             vi.fn(),
}));

vi.mock("../../config/prisma.js", () => ({
  prisma: {
    user:           { update: state.userUpdate },
    $queryRawUnsafe: vi.fn(),
  },
}));

vi.mock("../../config/supabaseClient.js", () => ({
  supabase: {},
  supabaseAdmin: {
    auth: {
      admin: {
        getUserById:    state.getUserById,
        updateUserById: state.updateUserById,
        signOut:        state.adminSignOut,
      },
    },
  },
  createAnonClient: state.createAnonClient,
}));

vi.mock("../../core/auth/auth.identity.js", () => {
  const hasPassword = (user: {
    identities?: Array<{ provider: string }> | undefined;
    app_metadata?: Record<string, unknown> | undefined;
  }) =>
    (user.identities ?? []).some((identity) => identity.provider === "email") ||
    user.app_metadata?.["provider"] === "email";

  return {
    findUserByIdentity:           vi.fn(),
    findOrCreateUser:             vi.fn(),
    createIdentity:               vi.fn(),
    findSupabaseAuthUser:         state.findSupabaseAuthUser,
    authUserHasPassword:          hasPassword,
    resolveAuthUserHasPassword:   (user: Parameters<typeof hasPassword>[0]) =>
      Promise.resolve(hasPassword(user)),
  };
});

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

import { changePassword, userHasPassword } from "../../core/auth/auth.service.js";

const passwordAccount = {
  id:            "supabase-uid-123",
  email:         "customer@example.com",
  identities:    [{ provider: "email" }],
  app_metadata:  { provider: "email" },
};

const googleAccount = {
  id:            "supabase-uid-google",
  email:         "google@example.com",
  identities:    [{ provider: "google" }],
  app_metadata:  { provider: "google" },
};

describe("userHasPassword", () => {
  it("is true for email/password accounts", () => {
    expect(userHasPassword(passwordAccount)).toBe(true);
  });

  it("is false for OAuth-only accounts", () => {
    expect(userHasPassword(googleAccount)).toBe(false);
  });

  it("survives a missing identities array", () => {
    expect(userHasPassword({})).toBe(false);
  });
});

describe("changePassword", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.findSupabaseAuthUser.mockResolvedValue(passwordAccount);
    state.getUserById.mockResolvedValue({ data: { user: passwordAccount }, error: null });
    state.verifierSignIn.mockResolvedValue({ error: null });
    state.verifierSignOut.mockResolvedValue({ error: null });
    state.createAnonClient.mockReturnValue({
      auth: {
        signInWithPassword: state.verifierSignIn,
        signOut:            state.verifierSignOut,
      },
    });
    state.updateUserById.mockResolvedValue({ data: { user: passwordAccount }, error: null });
    state.adminSignOut.mockResolvedValue({ error: null });
    state.userUpdate.mockResolvedValue({});
  });

  it("updates the Supabase user resolved from the identity link, not the internal id", async () => {
    await changePassword("internal-user-uuid", "access-token-abc", {
      oldPassword: "OldPass@123",
      newPassword: "NewPass@456",
    });

    expect(state.findSupabaseAuthUser).toHaveBeenCalledWith("internal-user-uuid");
    expect(state.verifierSignIn).toHaveBeenCalledWith({
      email:    "customer@example.com",
      password: "OldPass@123",
    });
    // Verifier session is discarded immediately after the password check.
    expect(state.verifierSignOut).toHaveBeenCalled();

    expect(state.updateUserById).toHaveBeenCalledWith("supabase-uid-123", {
      password: "NewPass@456",
    });
    expect(state.updateUserById).not.toHaveBeenCalledWith(
      "internal-user-uuid",
      expect.anything(),
    );

    // passwordUpdatedAt is stamped on the internal row.
    expect(state.userUpdate).toHaveBeenCalledWith({
      where: { id: "internal-user-uuid" },
      data:  { passwordUpdatedAt: expect.any(Date) },
    });

    // Every session on every device is revoked with the caller's access token.
    expect(state.adminSignOut).toHaveBeenCalledWith("access-token-abc", "global");
    expect(state.auditLog).toHaveBeenCalledWith(
      "auth.password.change",
      expect.objectContaining({
        userId:   "internal-user-uuid",
        metadata: expect.objectContaining({ supabaseUid: "supabase-uid-123" }),
      }),
    );
  });

  it("rejects a wrong current password without touching the password", async () => {
    state.verifierSignIn.mockResolvedValue({
      error: { message: "Invalid login credentials" },
    });

    await expect(
      changePassword("internal-user-uuid", "token", {
        oldPassword: "wrong",
        newPassword: "NewPass@456",
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(state.updateUserById).not.toHaveBeenCalled();
    expect(state.adminSignOut).not.toHaveBeenCalled();
    expect(state.auditLog).toHaveBeenCalledWith(
      "auth.password.change_failure",
      expect.objectContaining({ userId: "internal-user-uuid" }),
    );
    // The throwaway session is still cleaned up on the failure path.
    expect(state.verifierSignOut).toHaveBeenCalled();
  });

  it("rejects OAuth-only accounts before verifying anything", async () => {
    state.findSupabaseAuthUser.mockResolvedValue(googleAccount);

    await expect(
      changePassword("internal-user-uuid", "token", {
        oldPassword: "whatever",
        newPassword: "NewPass@456",
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(state.createAnonClient).not.toHaveBeenCalled();
    expect(state.updateUserById).not.toHaveBeenCalled();
  });

  it("returns 404 when no live Supabase user is linked", async () => {
    state.findSupabaseAuthUser.mockResolvedValue(null);

    await expect(
      changePassword("orphan-user", "token", {
        oldPassword: "OldPass@123",
        newPassword: "NewPass@456",
      }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("still succeeds when the global sign-out call fails", async () => {
    state.adminSignOut.mockResolvedValue({ error: { message: "network" } });

    await expect(
      changePassword("internal-user-uuid", "token", {
        oldPassword: "OldPass@123",
        newPassword: "NewPass@456",
      }),
    ).resolves.toBeUndefined();

    expect(state.auditLog).toHaveBeenCalledWith(
      "auth.password.change",
      expect.objectContaining({
        metadata: expect.objectContaining({ sessionsRevoked: false }),
      }),
    );
  });
});
