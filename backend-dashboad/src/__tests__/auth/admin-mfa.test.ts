import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(), enroll: vi.fn(), unenroll: vi.fn(), verify: vi.fn(),
  identity: vi.fn(), user: vi.fn(), findSession: vi.fn(), openSession: vi.fn(), updateSession: vi.fn(), deleteSessions: vi.fn(),
}));
vi.mock("../../config/prisma.js", () => ({
  prisma: {
    userIdentity: { findUnique: mocks.identity },
    user: { findUnique: mocks.user },
    adminSession: {
      findFirst: mocks.findSession, upsert: mocks.openSession,
      updateMany: mocks.updateSession, deleteMany: mocks.deleteSessions,
    },
  },
}));
vi.mock("../../config/supabaseClient.js", () => ({
  supabaseAdmin: { auth: { getUser: mocks.getUser } },
  createAnonClient: () => ({ auth: { mfa: {
    enroll: mocks.enroll, unenroll: mocks.unenroll, challengeAndVerify: mocks.verify,
  } } }),
}));
vi.mock("../../core/auth/auth.audit.js", () => ({ auditLog: vi.fn() }));

import { prepareAdminMfa, verifyAdminMfa } from "../../core/auth/admin.mfa.js";
import { resolveAccessPrincipal } from "../../core/auth/auth.principal.js";
import {
  ADMIN_SESSION_IDLE_MS, ADMIN_SESSION_MAX_MS, checkAdminSession, openAdminSession,
  removeAdminSession, renewAdminMfa, requireRecentAdminMfa, verifiedAdminSessionId,
} from "../../core/auth/admin.session.js";

const sessionId = "7ef924bb-3a32-4f1c-859b-74caad0d2780";
const factorId = "9460947c-7fb0-4a7a-a914-345f92978dea";
const userId = "local-admin";
const providerId = "provider-admin";
const confirmed = "2026-10-01T00:00:00Z";
const providerUser = { id: providerId, email_confirmed_at: confirmed, factors: [] as object[] };

function token(aal: "aal1" | "aal2", minutesAgo = 0) {
  const timestamp = Math.floor(Date.now() / 1_000) - minutesAgo * 60;
  const payload = { session_id: sessionId, aal, iat: timestamp, amr: [{ method: "password", timestamp }] };
  return `mock.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.mock`;
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: providerUser }, error: null });
  mocks.identity.mockResolvedValue({ user: { id: userId, email: "staff@example.test", role: "admin" } });
  mocks.user.mockResolvedValue({ adminAccess: "finance", profile: { id: "profile" } });
  mocks.findSession.mockResolvedValue({ id: sessionId });
  mocks.updateSession.mockResolvedValue({ count: 1 });
});

describe("admin MFA boundary", () => {
  it("rejects a password-only session even if the account has an explicit admin role", async () => {
    await expect(resolveAccessPrincipal(token("aal1"), "admin")).rejects.toMatchObject({ code: "ADMIN_MFA_REQUIRED" });
    expect(mocks.findSession).not.toHaveBeenCalled();
  });

  it("denies legacy admins who have no explicit assignment, even with a verified token", async () => {
    mocks.user.mockResolvedValue({ adminAccess: null, profile: { id: "profile" } });
    await expect(resolveAccessPrincipal(token("aal2"), "admin")).rejects.toMatchObject({ statusCode: 401 });
    expect(mocks.findSession).not.toHaveBeenCalled();
  });

  it("starts enrollment for a new admin and keeps the app session closed", async () => {
    mocks.enroll.mockResolvedValue({ data: { id: factorId, totp: { qr_code: "qr", secret: "secret" } } });
    await expect(prepareAdminMfa(token("aal1"))).resolves.toMatchObject({ mode: "enroll", factorId });
    expect(mocks.openSession).not.toHaveBeenCalled();
  });

  it("offers a challenge when an authenticator is already verified", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: {
      ...providerUser, factors: [{ id: factorId, factor_type: "totp", status: "verified" }],
    } } });
    await expect(prepareAdminMfa(token("aal1"))).resolves.toMatchObject({ mode: "challenge", factors: [{ id: factorId }] });
    expect(mocks.enroll).not.toHaveBeenCalled();
  });

  it("requires a fresh password-stage token before enrolling or verifying a factor", async () => {
    await expect(prepareAdminMfa(token("aal1", 6))).rejects.toMatchObject({ code: "ADMIN_MFA_EXPIRED" });
    expect(mocks.enroll).not.toHaveBeenCalled();
  });

  it("opens an app session only after a successful AAL2 verification", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: {
      ...providerUser, factors: [{ id: factorId, factor_type: "totp", status: "unverified" }],
    } } });
    mocks.verify.mockResolvedValueOnce({ data: null, error: { status: 422 } });
    await expect(verifyAdminMfa(token("aal1"), "000000", factorId)).rejects.toMatchObject({ code: "ADMIN_MFA_CODE_INVALID" });
    expect(mocks.openSession).not.toHaveBeenCalled();

    mocks.verify.mockResolvedValueOnce({
      data: { access_token: token("aal2"), refresh_token: "refresh-token", user: providerUser }, error: null,
    });
    await expect(verifyAdminMfa(token("aal1"), "123456", factorId)).resolves.toMatchObject({ user: { adminAccess: "finance" } });
    expect(mocks.verify).toHaveBeenCalledWith({ factorId, code: "123456" });
    expect(mocks.openSession).toHaveBeenCalledOnce();
  });

  it("does not trust an AAL2 provider session absent from the app session ledger", async () => {
    mocks.findSession.mockResolvedValue(null);
    await expect(resolveAccessPrincipal(token("aal2"), "admin")).rejects.toMatchObject({ code: "ADMIN_SESSION_EXPIRED" });
  });
});

describe("admin session lifecycle", () => {
  const now = new Date("2026-12-13T10:00:00Z");

  it("uses an absolute deadline and cannot extend it with activity or duplicate verification", async () => {
    await openAdminSession(sessionId, userId, now);
    expect(mocks.openSession).toHaveBeenCalledWith({
      where: { id: sessionId }, update: {},
      create: { id: sessionId, userId, expiresAt: new Date(now.getTime() + ADMIN_SESSION_MAX_MS), lastActiveAt: now, verifiedAt: now },
    });
    await checkAdminSession(sessionId, userId, true, now);
    expect(mocks.updateSession).toHaveBeenCalledWith({
      where: {
        id: sessionId, userId, expiresAt: { gt: now },
        lastActiveAt: { gt: new Date(now.getTime() - ADMIN_SESSION_IDLE_MS) },
        user: { role: "admin", adminAccess: { not: null } },
      },
      data: { lastActiveAt: now },
    });
    mocks.updateSession.mockResolvedValueOnce({ count: 0 });
    await expect(checkAdminSession(sessionId, userId, true, now)).rejects.toMatchObject({ code: "ADMIN_SESSION_EXPIRED" });
  });

  it("leaves activity unchanged when merely reading or refreshing the session", async () => {
    await checkAdminSession(sessionId, userId, false, now);
    expect(mocks.findSession).toHaveBeenCalledOnce();
    expect(mocks.updateSession).not.toHaveBeenCalled();
  });

  it("requires a recent verifier before a sensitive action and can renew within a valid session", async () => {
    mocks.findSession.mockResolvedValueOnce(null);
    await expect(requireRecentAdminMfa(sessionId, userId, now)).rejects.toMatchObject({ code: "ADMIN_MFA_RECENT_REQUIRED" });
    expect(mocks.findSession).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ verifiedAt: { gt: new Date(now.getTime() - 10 * 60_000) } }),
    }));
    await renewAdminMfa(sessionId, userId, now);
    expect(mocks.updateSession).toHaveBeenCalledWith(expect.objectContaining({ data: { verifiedAt: now, lastActiveAt: now } }));
  });

  it("supports current-device and all-device revocation", async () => {
    const id = verifiedAdminSessionId(token("aal2"));
    await removeAdminSession(id, userId, "local");
    await removeAdminSession(id, userId, "global");
    expect(mocks.deleteSessions).toHaveBeenNthCalledWith(1, { where: { id, userId } });
    expect(mocks.deleteSessions).toHaveBeenNthCalledWith(2, { where: { userId } });
  });
});
