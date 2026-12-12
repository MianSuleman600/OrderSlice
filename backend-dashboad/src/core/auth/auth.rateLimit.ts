// src/core/auth/auth.rateLimit.ts
//
// ┌─────────────────────────────────────────────────────────────────────────┐
// │  Rate Limiter — per-endpoint, per-tenant aware                          │
// │                                                                          │
// │  Strategy per endpoint:                                                  │
// │    login           → IP + email   (blocks credential stuffing)          │
// │    register        → IP           (blocks mass account creation)         │
// │    otp verify      → IP + email   (blocks OTP brute-force)              │
// │    resend OTP      → IP + email   (blocks email flooding)               │
// │    forgot password → email only   (blocks enumeration bombing)          │
// │    refresh         → IP           (blocks session hijack loops)         │
// │    general         → IP           (catchall)                            │
// │                                                                          │
// │  Redis store:                                                            │
// │    Install `rate-limit-redis` + `ioredis` and uncomment the store       │
// │    block below for distributed deployments (multiple server instances). │
// │    Without it, limits are per-process (fine for single-instance).       │
// └─────────────────────────────────────────────────────────────────────────┘

// Install: npm install express-rate-limit
// Types are bundled — no @types package needed.
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import type { Options } from "express-rate-limit";
import type { Request, Response }  from "express";

// =============================================================================
// REDIS STORE (optional — uncomment for distributed deployments)
// =============================================================================
//
// import RedisStore from "rate-limit-redis";
// import { Redis }  from "ioredis";
//
// const redisClient = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379");
//
// function redisStore(prefix: string) {
//   return new RedisStore({
//     sendCommand: (...args: string[]) => redisClient.call(...args) as any,
//     prefix:      `rl:${prefix}:`,
//   });
// }

// =============================================================================
// KEY GENERATORS
// =============================================================================

/**
 * IP address only — suitable for endpoints where email isn't in the body.
 * `ipKeyGenerator` normalises IPv6 addresses to a /64 subnet so a single
 * client cannot trivially rotate through addresses to escape the limit.
 */
const byIp = (req: Request): string => ipKeyGenerator(req.clientIp ?? req.ip ?? "unknown");

/**
 * IP + lowercased email — tightest key for login / OTP endpoints.
 * An attacker changing their email gets a fresh bucket, but the IP bucket
 * still limits the total blast radius.
 */
const byIpEmail = (req: Request): string => {
  const email = (req.body as { email?: unknown })?.email;
  const key   = typeof email === "string" ? email.toLowerCase().trim() : "";
  return `${byIp(req)}:${key}`;
};

/**
 * Email only — used for forgot-password to rate-limit per target inbox
 * regardless of the requester's IP (useful behind a NAT where many users
 * share one IP).
 */
const byEmail = (req: Request): string => {
  const email = (req.body as { email?: unknown })?.email;
  return typeof email === "string" ? email.toLowerCase().trim() : byIp(req);
};

const ACCESS_COOKIE_NAMES = [
  "customer_access_token",
  "owner_access_token",
  "admin_access_token",
] as const;

/**
 * Supabase subject (`sub`) from the access-token cookie, WITHOUT verifying
 * the signature. Used only as a rate-limit bucket key — the route itself
 * still authenticates the token. Falls back to the IP when no token is set.
 */
function accessTokenSubject(req: Request): string | null {
  const cookies = (req as Request & { cookies?: Record<string, unknown> }).cookies;
  if (!cookies) return null;

  for (const name of ACCESS_COOKIE_NAMES) {
    const token = cookies[name];
    if (typeof token !== "string") continue;
    const parts = token.split(".");
    if (parts.length !== 3) continue;
    try {
      const payload = JSON.parse(
        Buffer.from(parts[1]!, "base64url").toString("utf8"),
      ) as { sub?: unknown };
      if (typeof payload.sub === "string" && payload.sub) return payload.sub;
    } catch {
      // Malformed token — fall through to the IP bucket.
    }
  }
  return null;
}

/** Authenticated user id, falling back to the IP when no token is present. */
const byAccessSubject = (req: Request): string =>
  accessTokenSubject(req) ?? `ip:${byIp(req)}`;

// =============================================================================
// SHARED DEFAULTS
// =============================================================================

const DEFAULTS: Partial<Options> = {
  standardHeaders: "draft-7", // RateLimit-* headers (RFC 6585 draft)
  legacyHeaders:    false,
  // store: redisStore("auth"),  // ← uncomment for Redis
};

/** Returns a consistent error payload so the client can parse it reliably */
function makeMessage(message: string) {
  return (_req: Request, res: Response) => {
    res.status(429).json({ success: false, message });
  };
}

// =============================================================================
// LIMITERS
// =============================================================================

/**
 * LOGIN — 10 failed attempts per 15 minutes per IP+email combo.
 * Successful requests are NOT counted (skipSuccessfulRequests: true)
 * so legitimate users aren't penalised for normal usage.
 */
export const loginRateLimit = rateLimit({
  ...DEFAULTS,
  windowMs:               15 * 60 * 1_000, // 15 min
  max:                    10,
  keyGenerator:           byIpEmail,
  skipSuccessfulRequests: true,
  handler:                makeMessage("Too many failed login attempts — please try again in 15 minutes"),
});

/**
 * REGISTER — 5 registrations per hour per IP.
 * Prevents mass account creation from a single source.
 */
export const registerRateLimit = rateLimit({
  ...DEFAULTS,
  windowMs:     60 * 60 * 1_000, // 1 hour
  max:          5,
  keyGenerator: byIp,
  handler:      makeMessage("Too many registration attempts — please try again in an hour"),
});

/**
 * OTP VERIFY — 10 attempts per 15 minutes per IP+email.
 * After 10 wrong guesses the code is effectively locked; user must resend.
 */
export const otpVerifyRateLimit = rateLimit({
  ...DEFAULTS,
  windowMs:               15 * 60 * 1_000,
  max:                    10,
  keyGenerator:           byIpEmail,
  skipSuccessfulRequests: true,
  handler:                makeMessage("Too many verification attempts — please request a new code"),
});

/**
 * RESEND OTP — 5 resends per hour per IP+email.
 * Guards against flooding a victim's inbox.
 */
export const resendOtpRateLimit = rateLimit({
  ...DEFAULTS,
  windowMs:     60 * 60 * 1_000,
  max:          5,
  keyGenerator: byIpEmail,
  handler:      makeMessage("Too many resend requests — please wait before requesting a new code"),
});

/**
 * FORGOT PASSWORD — 5 requests per hour per target email.
 * Prevents mailbox bombing regardless of source IP.
 */
export const forgotPasswordRateLimit = rateLimit({
  ...DEFAULTS,
  windowMs:     60 * 60 * 1_000,
  max:          5,
  keyGenerator: byEmail,
  handler:      makeMessage("Too many password reset requests — please try again in an hour"),
});

/**
 * SENSITIVE ACCOUNT ACTIONS — 10 attempts per 15 minutes per signed-in user.
 *
 * Keyed on the Supabase subject rather than the IP so mobile-carrier NAT
 * (thousands of users behind one IP) cannot let one user lock out others.
 * Applied to change-password and delete-account, which both verify the
 * current password. Successful requests are not counted.
 */
export const sensitiveUserRateLimit = rateLimit({
  ...DEFAULTS,
  windowMs:               15 * 60 * 1_000,
  max:                    10,
  keyGenerator:           byAccessSubject,
  skipSuccessfulRequests: true,
  handler:                makeMessage("Too many attempts — please try again in 15 minutes"),
});

/**
 * SENSITIVE ACCOUNT ACTIONS — loose 50 attempts per 15 minutes per IP.
 * A second, wider net that still catches scripted abuse from one source
 * without punishing legitimate users behind carrier-grade NAT.
 */
export const sensitiveIpRateLimit = rateLimit({
  ...DEFAULTS,
  windowMs:               15 * 60 * 1_000,
  max:                    50,
  keyGenerator:           byIp,
  skipSuccessfulRequests: true,
  handler:                makeMessage("Too many attempts from this network — please try again in 15 minutes"),
});

/**
 * TOKEN REFRESH — 60 refreshes per 15 minutes per IP.
 * Prevents silent token harvesting loops.
 */
export const refreshRateLimit = rateLimit({
  ...DEFAULTS,
  windowMs:     15 * 60 * 1_000,
  max:          60,
  keyGenerator: byIp,
  handler:      makeMessage("Too many refresh requests — please try again shortly"),
});

/**
 * GENERAL AUTH — 200 requests per 15 minutes per IP.
 * Catchall applied at the router level before endpoint-specific limits.
 */
export const generalAuthRateLimit = rateLimit({
  ...DEFAULTS,
  windowMs:     15 * 60 * 1_000,
  max:          200,
  keyGenerator: byIp,
  handler:      makeMessage("Too many requests — please slow down"),
});