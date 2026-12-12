import { describe, it, expect } from "vitest";
import {
  TOKEN_CLOCK_SKEW_MS,
  assertSessionUsable,
  authMethodTimestamp,
  isAnonymizedEmail,
  signedInWithin,
  tokenIssuedAt,
} from "../../core/auth/auth.session.js";

/** Build an unsigned JWT-shaped token with the given claims. */
function tokenWith(claims: Record<string, unknown>): string {
  const encode = (value: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode(claims)}.signature`;
}

const before = new Date("2026-06-01T10:00:00.000Z");
const after  = new Date("2026-06-01T10:05:00.000Z");

describe("tokenIssuedAt", () => {
  it("reads iat (seconds) as a Date", () => {
    const issued = new Date("2026-06-01T09:59:00.000Z");
    const token = tokenWith({ iat: Math.floor(issued.getTime() / 1_000) });

    expect(tokenIssuedAt(token)?.toISOString()).toBe(issued.toISOString());
  });

  it("returns null for malformed tokens", () => {
    expect(tokenIssuedAt("not-a-jwt")).toBeNull();
    expect(tokenIssuedAt("a.b")).toBeNull();
    expect(tokenIssuedAt(tokenWith({ iat: "yesterday" }))).toBeNull();
  });
});

describe("authMethodTimestamp / signedInWithin", () => {
  it("reads the latest amr timestamp", () => {
    const first  = Math.floor(new Date("2026-06-01T09:00:00.000Z").getTime() / 1_000);
    const second = Math.floor(new Date("2026-06-01T09:55:00.000Z").getTime() / 1_000);
    const token = tokenWith({
      amr: [
        { method: "password", timestamp: first },
        { method: "oauth", timestamp: second },
      ],
    });

    expect(authMethodTimestamp(token)?.toISOString()).toBe(
      new Date(second * 1_000).toISOString(),
    );
  });

  it("falls back to iat when amr has no timestamps", () => {
    const issued = new Date("2026-06-01T09:00:00.000Z");
    const token = tokenWith({
      iat: Math.floor(issued.getTime() / 1_000),
      amr: [{ method: "oauth" }],
    });

    expect(authMethodTimestamp(token)?.toISOString()).toBe(issued.toISOString());
  });

  it("accepts a sign-in inside the window and rejects an old one", () => {
    const nowSeconds = Math.floor(Date.now() / 1_000);
    const fresh = tokenWith({ amr: [{ method: "oauth", timestamp: nowSeconds - 60 }] });
    const old   = tokenWith({ amr: [{ method: "oauth", timestamp: nowSeconds - 3_600 }] });

    expect(signedInWithin(fresh, 10 * 60 * 1_000)).toBe(true);
    expect(signedInWithin(old, 10 * 60 * 1_000)).toBe(false);
  });

  it("rejects malformed tokens", () => {
    expect(signedInWithin("not-a-jwt", 10 * 60 * 1_000)).toBe(false);
  });
});

describe("isAnonymizedEmail", () => {  it("detects anonymized addresses", () => {
    expect(isAnonymizedEmail("deleted+abc@deleted.orderslice.invalid")).toBe(true);
    expect(isAnonymizedEmail("customer@example.com")).toBe(false);
    expect(isAnonymizedEmail(null)).toBe(false);
  });
});

describe("assertSessionUsable", () => {
  it("rejects sessions for deleted (anonymized) accounts", () => {
    expect(() =>
      assertSessionUsable({
        email:          "deleted+abc@deleted.orderslice.invalid",
        passwordUpdatedAt: null,
        tokenIssuedAt:  after,
      }),
    ).toThrow(/deleted/i);
  });

  it("rejects pending_deletion and deleted customers", () => {
    for (const customerStatus of ["pending_deletion", "deleted"]) {
      expect(() =>
        assertSessionUsable({
          email:          "customer@example.com",
          passwordUpdatedAt: null,
          customerStatus,
          tokenIssuedAt:  after,
        }),
      ).toThrow(/deleted/i);
    }
  });

  it("rejects an access token issued before the last password change", () => {
    // Supabase keeps old JWTs valid until expiry — this is the server-side
    // revocation point the user asked for.
    expect(() =>
      assertSessionUsable({
        email:          "customer@example.com",
        passwordUpdatedAt: after,
        tokenIssuedAt:  before,
      }),
    ).toThrow(/password changed/i);
  });

  it("allows tokens issued after the password change", () => {
    expect(() =>
      assertSessionUsable({
        email:          "customer@example.com",
        passwordUpdatedAt: before,
        tokenIssuedAt:  after,
      }),
    ).not.toThrow();
  });

  it("tolerates small clock skew between Supabase and the API", () => {
    const issued = new Date(after.getTime() - TOKEN_CLOCK_SKEW_MS + 1_000);

    expect(() =>
      assertSessionUsable({
        email:          "customer@example.com",
        passwordUpdatedAt: after,
        tokenIssuedAt:  issued,
      }),
    ).not.toThrow();
  });

  it("allows sessions for accounts that never changed a password", () => {
    expect(() =>
      assertSessionUsable({
        email:          "customer@example.com",
        passwordUpdatedAt: null,
        tokenIssuedAt:  before,
      }),
    ).not.toThrow();
  });

  it("allows active customers with a fresh token", () => {
    expect(() =>
      assertSessionUsable({
        email:          "customer@example.com",
        passwordUpdatedAt: before,
        customerStatus: "active",
        tokenIssuedAt:  after,
      }),
    ).not.toThrow();
  });
});
