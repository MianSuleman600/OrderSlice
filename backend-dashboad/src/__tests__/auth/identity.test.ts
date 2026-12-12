import { describe, it, expect, vi, beforeEach } from "vitest";

const state = vi.hoisted(() => ({
  findMany:       vi.fn(),
  queryRawUnsafe: vi.fn(),
  getUserById:    vi.fn(),
}));

vi.mock("../../config/prisma.js", () => ({
  prisma: {
    userIdentity:    { findMany: state.findMany },
    $queryRawUnsafe: state.queryRawUnsafe,
  },
}));

vi.mock("../../config/supabaseClient.js", () => ({
  supabaseAdmin: {
    auth: {
      admin: { getUserById: state.getUserById },
    },
  },
}));

import {
  findSupabaseAuthUser,
  authUserHasPassword,
  resolveAuthUserHasPassword,
} from "../../core/auth/auth.identity.js";

const liveUser = (id: string) => ({ data: { user: { id, email: `${id}@example.com` } }, error: null });
const missing   = { data: { user: null }, error: { message: "not found" } };

describe("findSupabaseAuthUser", () => {
  beforeEach(() => vi.resetAllMocks());

  it("resolves the Supabase UID from the identity row, not the internal id", async () => {
    state.findMany.mockResolvedValue([{ providerUserId: "supabase-uid-1" }]);
    state.getUserById.mockResolvedValue(liveUser("supabase-uid-1"));

    const user = await findSupabaseAuthUser("internal-id");

    expect(user).toMatchObject({ id: "supabase-uid-1" });
    expect(state.getUserById).toHaveBeenCalledWith("supabase-uid-1");
    expect(state.getUserById).not.toHaveBeenCalledWith("internal-id");
  });

  it("skips stale identity rows and uses the next live account", async () => {
    state.findMany.mockResolvedValue([
      { providerUserId: "stale-uid" },
      { providerUserId: "live-uid" },
    ]);
    state.getUserById
      .mockResolvedValueOnce(missing)
      .mockResolvedValueOnce(liveUser("live-uid"));

    const user = await findSupabaseAuthUser("internal-id");

    expect(user).toMatchObject({ id: "live-uid" });
  });

  it("falls back to the internal id for legacy rows where User.id === UID", async () => {
    state.findMany.mockResolvedValue([]);
    state.getUserById.mockResolvedValue(liveUser("internal-id"));

    const user = await findSupabaseAuthUser("internal-id");

    expect(user).toMatchObject({ id: "internal-id" });
    expect(state.getUserById).toHaveBeenCalledWith("internal-id");
  });

  it("returns null when no live Supabase user is linked", async () => {
    state.findMany.mockResolvedValue([{ providerUserId: "stale-uid" }]);
    state.getUserById.mockResolvedValue(missing);

    await expect(findSupabaseAuthUser("orphan")).resolves.toBeNull();
  });
});

describe("password state", () => {
  beforeEach(() => vi.resetAllMocks());

  it("reports true from identity metadata without querying the database", async () => {
    const has = await resolveAuthUserHasPassword({
      id:           "uid-1",
      identities:   [{ provider: "email" }],
      app_metadata: { provider: "email" },
    });

    expect(has).toBe(true);
    expect(state.queryRawUnsafe).not.toHaveBeenCalled();
  });

  it("reports true for a Google account that later gained a password", async () => {
    state.queryRawUnsafe.mockResolvedValue([{ has_password: true }]);

    const has = await resolveAuthUserHasPassword({
      id:           "uid-google",
      identities:   [{ provider: "google" }],
      app_metadata: { provider: "google" },
    });

    expect(has).toBe(true);
    expect(state.queryRawUnsafe).toHaveBeenCalledWith(
      expect.stringContaining("encrypted_password"),
      "uid-google",
    );
  });

  it("reports false when encrypted_password is null", async () => {
    state.queryRawUnsafe.mockResolvedValue([{ has_password: false }]);

    await expect(
      resolveAuthUserHasPassword({ id: "uid-google", app_metadata: { provider: "google" } }),
    ).resolves.toBe(false);
  });

  it("fails closed (false) when the lookup throws", async () => {
    state.queryRawUnsafe.mockRejectedValue(new Error("permission denied"));

    await expect(
      resolveAuthUserHasPassword({ id: "uid-1", identities: [{ provider: "google" }] }),
    ).resolves.toBe(false);
  });

  it("authUserHasPassword is metadata-only", () => {
    expect(authUserHasPassword({ app_metadata: { provider: "email" } })).toBe(true);
    expect(authUserHasPassword({ identities: [{ provider: "google" }] })).toBe(false);
  });
});
