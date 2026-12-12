// src/core/auth/auth.session.ts
//
// Server-side session freshness checks.
//
// Supabase access tokens are self-contained JWTs: `admin.signOut(..., "global")`
// revokes the refresh tokens, but an access token that was already issued
// stays valid until it expires (default ~1 hour). These helpers close that gap
// by comparing the token's `iat` with `User.passwordUpdatedAt`, and by
// rejecting accounts that are deleted or awaiting deletion.

import { AppError } from "../../utils/AppError.js";

const ANONYMIZED_EMAIL_SUFFIX = "@deleted.orderslice.invalid";
const ANONYMIZED_EMAIL_PREFIX = "deleted+";

/**
 * Clock tolerance for `iat` vs `passwordUpdatedAt`.
 * Supabase and the API server keep separate clocks; without a small allowance
 * a token issued right after a password change could be rejected.
 */
export const TOKEN_CLOCK_SKEW_MS = 5_000;

/** Decode a JWT payload without verifying the signature. */
export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) return null;

  try {
    const json = Buffer.from(parts[1], "base64url").toString("utf8");
    const payload: unknown = JSON.parse(json);
    if (typeof payload !== "object" || payload === null) return null;
    return payload as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** `iat` (seconds) from a JWT, as a Date. Null when absent/malformed. */
export function tokenIssuedAt(token: string): Date | null {
  const payload = decodeJwtPayload(token);
  const iat = payload?.["iat"];
  return typeof iat === "number" && Number.isFinite(iat) ? new Date(iat * 1_000) : null;
}

/**
 * Latest authentication time from the `amr` claim (GoTrue v2 writes
 * `[{ method, timestamp }]`, timestamp in seconds), falling back to `iat`.
 *
 * Used for re-authentication checks where "when did this session actually
 * sign in" matters more than token age.
 */
export function authMethodTimestamp(token: string): Date | null {
  const payload = decodeJwtPayload(token);
  const amr = payload?.["amr"];

  let latestSeconds = 0;
  if (Array.isArray(amr)) {
    for (const entry of amr) {
      if (!entry || typeof entry !== "object") continue;
      const timestamp = (entry as { timestamp?: unknown }).timestamp;
      if (typeof timestamp === "number" && Number.isFinite(timestamp) && timestamp > latestSeconds) {
        latestSeconds = timestamp;
      }
    }
  }

  return latestSeconds > 0 ? new Date(latestSeconds * 1_000) : tokenIssuedAt(token);
}

/** True when the token's sign-in (amr/iat) is within `withinMs` of now. */
export function signedInWithin(token: string, withinMs: number): boolean {
  const signedInAt = authMethodTimestamp(token);
  if (!signedInAt) return false;
  const age = Date.now() - signedInAt.getTime();
  // Reject future-dated claims beyond the clock-skew allowance as well.
  return age <= withinMs && age >= -TOKEN_CLOCK_SKEW_MS;
}

/** True for rows anonymized by the account-deletion flow. */
export function isAnonymizedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.startsWith(ANONYMIZED_EMAIL_PREFIX) && email.endsWith(ANONYMIZED_EMAIL_SUFFIX);
}

export type SessionSubject = {
  email: string | null | undefined;
  passwordUpdatedAt: Date | null | undefined;
  customerStatus?: string | null | undefined;
  tokenIssuedAt: Date | null;
};

/**
 * Throws 401 when the session must no longer be honoured:
 *  - account is anonymized (deleted),
 *  - customer is pending_deletion or deleted,
 *  - the token was issued before the last password change.
 */
export function assertSessionUsable(subject: SessionSubject): void {
  if (isAnonymizedEmail(subject.email)) {
    throw new AppError("This account has been deleted", 401);
  }

  if (subject.customerStatus === "pending_deletion" || subject.customerStatus === "deleted") {
    throw new AppError("This account has been deleted", 401);
  }

  if (subject.passwordUpdatedAt && subject.tokenIssuedAt) {
    const issuedWithSkew = subject.tokenIssuedAt.getTime() + TOKEN_CLOCK_SKEW_MS;
    if (issuedWithSkew < subject.passwordUpdatedAt.getTime()) {
      throw new AppError("Your password changed — please sign in again", 401);
    }
  }
}
