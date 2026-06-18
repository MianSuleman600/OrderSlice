// src/middleware/rateLimiter.ts
//
// Production-ready rate limiter for a multi-tenant pizza-shop backend.
//
// Strategy
// ────────
// • Primary store  : Redis (via ioredis) — shared across multiple Node processes
//                    / replicas, survives restarts, accurate under load.
// • Fallback store : In-process Map — used automatically if Redis is unavailable
//                    (e.g. local dev without Docker, Redis restart).  Accurate
//                    within a single process; fine for development and low-traffic
//                    single-instance deployments.
//
// Algorithm : Fixed window counter (simplest, lowest overhead).
//             For very strict anti-abuse you can swap to sliding window by
//             replacing the Redis INCR block with a Lua script — the interface
//             stays the same.
//
// Key anatomy
// ───────────
//   rl:{keyBy}:{identifier}:{route-fingerprint}
//
//   keyBy       = "shopId" | "userId" | "ip"
//   identifier  = actual value (e.g. "uuid-of-shop")
//   route-fp    = METHOD:basePath  (keeps limits separate per endpoint)
//
// Why not `express-rate-limit`?
// ─────────────────────────────
// The popular package works well but its multi-tenant `keyGenerator` story
// requires extra configuration and its MemoryStore is not safe for clustered
// deployments.  This implementation is ~150 LOC, has zero hidden behaviour,
// and is tuned exactly to the pizza-shop use-case.

import type { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError.js";
import { logger } from "../lib/logger.js";

const log = logger.child({ module: "rate-limiter" });

// ─── Redis (optional peer dependency) ────────────────────────────────────────

let redis: import("ioredis").Redis | null = null;

/**
 * Call once at application bootstrap if you have Redis available.
 *
 *   import { configureRateLimiterRedis } from "./middleware/rateLimiter.js";
 *   import Redis from "ioredis";
 *
 *   configureRateLimiterRedis(new Redis(process.env.REDIS_URL));
 */
export function configureRateLimiterRedis(client: import("ioredis").Redis): void {
  redis = client;
  log.info("Redis store configured");
}

// ─── In-memory fallback store ─────────────────────────────────────────────────

interface MemoryWindow {
  count:   number;
  resetAt: number; // epoch-ms
}

// Keyed by the full rate-limit key string.
const memoryStore = new Map<string, MemoryWindow>();

// Sweep expired windows every 60 s to prevent unbounded Map growth.
// Cleared in `teardownRateLimiter()` for clean test teardown.
let sweepTimer: ReturnType<typeof setInterval> | null = null;

function ensureSweep(): void {
  if (sweepTimer) return;
  sweepTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, win] of memoryStore) {
      if (win.resetAt <= now) memoryStore.delete(key);
    }
  }, 60_000);

  // Don't block process exit
  if (sweepTimer.unref) sweepTimer.unref();
}

/** Call in test afterAll / graceful shutdown to avoid leaked timers. */
export function teardownRateLimiter(): void {
  if (sweepTimer) {
    clearInterval(sweepTimer);
    sweepTimer = null;
  }
  memoryStore.clear();
}

// ─── Core hit logic ───────────────────────────────────────────────────────────

interface HitResult {
  count:     number; // hits in current window (including this one)
  remaining: number; // slots left
  resetAt:   number; // epoch-ms when window resets
  limited:   boolean;
}

async function hitRedis(key: string, max: number, windowMs: number): Promise<HitResult> {
  // All operations in a single round-trip via a pipeline.
  // INCR + PEXPIRE NX is atomic enough for our use case.
  // If you need strict atomicity use a Lua script.
  const pipeline = redis!.pipeline();
  pipeline.incr(key);
  pipeline.pttl(key);
  const [[, count], [, pttl]] = (await pipeline.exec()) as [
    [null, number],
    [null, number],
  ];

  // If the key is brand-new, set its expiry (NX = only if not set).
  if (pttl === -1) {
    await redis!.pexpire(key, windowMs);
  }

  const ttlMs   = pttl > 0 ? pttl : windowMs;
  const resetAt = Date.now() + ttlMs;

  return {
    count,
    remaining: Math.max(0, max - count),
    resetAt,
    limited:   count > max,
  };
}

function hitMemory(key: string, max: number, windowMs: number): HitResult {
  ensureSweep();

  const now = Date.now();
  let win   = memoryStore.get(key);

  if (!win || win.resetAt <= now) {
    win = { count: 0, resetAt: now + windowMs };
    memoryStore.set(key, win);
  }

  win.count += 1;

  return {
    count:     win.count,
    remaining: Math.max(0, max - win.count),
    resetAt:   win.resetAt,
    limited:   win.count > max,
  };
}

async function hit(key: string, max: number, windowMs: number): Promise<HitResult> {
  if (redis) {
    try {
      return await hitRedis(key, max, windowMs);
    } catch (err) {
      // Redis blip — fall back to memory so we don't break the request path
      console.warn("[RateLimiter] Redis error, falling back to memory store:", err);
    }
  }
  return hitMemory(key, max, windowMs);
}

// ─── Public interface ─────────────────────────────────────────────────────────

export type RateLimiterKeyBy = "shopId" | "userId" | "ip";

export interface RateLimiterOptions {
  /** Length of the fixed window in milliseconds. */
  windowMs: number;
  /** Maximum number of requests allowed per window. */
  max: number;
  /**
   * What to use as the bucket identifier.
   *
   * - "shopId"  — per-tenant limit (requires requireShop to have run first)
   * - "userId"  — per-user limit   (requires authenticate to have run first)
   * - "ip"      — per-IP limit     (useful for public / pre-auth routes)
   */
  keyBy: RateLimiterKeyBy;
  /**
   * Human-readable description shown in the 429 error message.
   * Defaults to "Too many requests".
   */
  message?: string;
  /**
   * Skip rate limiting entirely when this returns true.
   * Useful for whitelisting internal health checks or admin users.
   */
  skip?: (req: Request) => boolean;
}

/**
 * Factory that returns an Express middleware enforcing a fixed-window rate limit.
 *
 * @example
 * // 30 order creations per minute per shop
 * rateLimiter({ windowMs: 60_000, max: 30, keyBy: "shopId" })
 *
 * // 5 login attempts per 15 min per IP (public route)
 * rateLimiter({ windowMs: 900_000, max: 5, keyBy: "ip", message: "Too many login attempts" })
 */
export function rateLimiter(options: RateLimiterOptions) {
  const {
    windowMs,
    max,
    keyBy,
    message  = "Too many requests",
    skip,
  } = options;

  if (windowMs <= 0) throw new Error("[RateLimiter] windowMs must be > 0");
  if (max      <= 0) throw new Error("[RateLimiter] max must be > 0");

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // ── Optional skip ────────────────────────────────────────────────────
      if (skip?.(req)) {
        return next();
      }

      // ── Resolve the bucket identifier ─────────────────────────────────────
      let identifier: string | undefined;

      switch (keyBy) {
        case "shopId":
          identifier = req.shopId;
          break;
        case "userId":
          identifier = req.user?.id;
          break;
        case "ip":
          // Trust X-Forwarded-For only if you are behind a reverse proxy you
          // control (nginx, ALB, Cloudflare).  Validate this at infra level.
          identifier =
            (req.headers["x-forwarded-for"] as string | undefined)
              ?.split(",")[0]
              ?.trim() ?? req.socket.remoteAddress;
          break;
      }

      if (!identifier) {
        // Missing context is a configuration error, not a rate-limit event.
        // Let the request through and log a warning so it's visible in ops.
        log.warn({ keyBy, path: req.path }, "Could not resolve rate-limit identifier — skipping. Ensure authenticate/requireShop runs first.");
        return next();
      }

      // ── Build the bucket key ─────────────────────────────────────────────
      // req.baseUrl is the mount prefix (/api/v1) — the same for every owner
      // route, which caused all owner endpoints to share one counter.
      // req.route.path adds the specific route pattern (e.g. "/:id/status"),
      // giving each endpoint its own independent bucket.
      const routePath        = (req.route?.path as string | undefined) ?? req.path;
      const routeFingerprint = `${req.method}:${req.baseUrl}${routePath}`;
      const bucketKey        = `rl:${keyBy}:${identifier}:${routeFingerprint}`;

      // ── Hit the store ─────────────────────────────────────────────────────
      const result = await hit(bucketKey, max, windowMs);

      // ── Set standard rate-limit response headers ─────────────────────────
      // These follow the IETF draft-ietf-httpapi-ratelimit-headers spec.
      res.setHeader("X-RateLimit-Limit",     max);
      res.setHeader("X-RateLimit-Remaining", result.remaining);
      res.setHeader(
        "X-RateLimit-Reset",
        Math.ceil(result.resetAt / 1_000), // Unix timestamp in seconds
      );

      if (result.limited) {
        const retryAfterSeconds = Math.ceil((result.resetAt - Date.now()) / 1_000);
        res.setHeader("Retry-After", retryAfterSeconds);

        log.warn(
          { keyBy, identifier, route: routeFingerprint, ip: req.ip, event: "rate_limit_hit" },
          "Rate limit exceeded",
        );

        return next(
          new AppError(
            `${message}. Retry after ${retryAfterSeconds}s.`,
            429,
          ),
        );
      }

      next();
    } catch (err) {
      // Never let rate-limiter internals take down the request.
      log.error({ err }, "Rate limiter threw — failing open");
      next(); // fail-open: let the request through
    }
  };
}

// ─── Preset helpers ───────────────────────────────────────────────────────────
//
// Centralised presets keep the numbers in one place and document intent.
// Import these directly in your routers instead of inline objects to avoid
// magic numbers spread across the codebase.

/**
 * Order creation: 30 per minute per shop.
 * Blocks burst/double-submit spam without affecting normal order flow.
 */
export const orderCreateLimiter = rateLimiter({
  windowMs: 60_000,
  max:      30,
  keyBy:    "shopId",
  message:  "Too many orders created",
});

/**
 * Status transitions: 20 per 10 seconds per shop.
 * Prevents double-click race conditions on the operator dashboard.
 */
export const orderStatusLimiter = rateLimiter({
  windowMs: 10_000,
  max:      20,
  keyBy:    "shopId",
  message:  "Too many status updates",
});

/**
 * Public auth routes (login, forgot-password): 10 per 15 minutes per IP.
 * Slows credential-stuffing and brute-force attacks.
 */
export const authLimiter = rateLimiter({
  windowMs: 900_000,
  max:      10,
  keyBy:    "ip",
  message:  "Too many authentication attempts",
});

/**
 * Menu / catalog reads: 300 per minute per shop.
 * Loose enough that customer apps polling for availability aren't blocked.
 */
export const menuReadLimiter = rateLimiter({
  windowMs: 60_000,
  max:      300,
  keyBy:    "shopId",
  message:  "Too many menu requests",
});