// src/middleware/responseCache.ts
//
// Thin Redis-backed response cache for read-heavy public endpoints.
//
// Strategy:
//   • Keyed by full URL path + query string so /menu?shopId=x and /menu?shopId=y
//     get independent buckets.
//   • Only 200 OK JSON responses are cached.
//   • If Redis is unavailable the middleware is a transparent pass-through.
//   • Cache is bypassed entirely when the client sends Cache-Control: no-cache
//     (e.g. browser hard-refresh) — honoured so developers can test live data.
//   • X-Cache: HIT / MISS header is added so infra can monitor effectiveness.
//
// Cache invalidation:
//   Call invalidateCache(pattern) from any mutation handler to purge related keys.
//   Pattern is a glob: "http-cache:/api/v1/customer/shops/*"

import type { Request, Response, NextFunction } from "express";
import { getRedisClient } from "../config/redis.js";
import { logger } from "../lib/logger.js";

const log = logger.child({ module: "response-cache" });
const KEY_PREFIX = "http-cache:";

export function cacheResponse(ttlSeconds: number) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    // Only cache GET requests
    if (req.method !== "GET") return next();

    // Respect Cache-Control: no-cache from client (developer/debug use)
    if (req.headers["cache-control"] === "no-cache") return next();

    const client = getRedisClient();
    if (!client) return next(); // Redis not available — pass through

    const cacheKey = `${KEY_PREFIX}${req.originalUrl}`;

    try {
      const cached = await client.get(cacheKey);
      if (cached) {
        res.setHeader("X-Cache", "HIT");
        res.setHeader("Content-Type", "application/json");
        res.status(200).send(cached);
        return;
      }
    } catch (err) {
      log.warn({ err, cacheKey }, "Redis GET failed — serving from DB");
    }

    // Intercept res.json to populate cache after successful response
    const originalJson = res.json.bind(res);
    res.json = (body: unknown): Response => {
      if (res.statusCode === 200 && client) {
        const serialized = JSON.stringify(body);
        client.setex(cacheKey, ttlSeconds, serialized).catch((err: unknown) => {
          log.warn({ err, cacheKey }, "Redis SETEX failed");
        });
      }
      res.setHeader("X-Cache", "MISS");
      return originalJson(body);
    };

    next();
  };
}

/**
 * Purge all cached keys matching a glob pattern.
 * Call this from mutation handlers to keep cache fresh.
 *
 * @example
 * // After vendor updates their menu:
 * await invalidateCache(`http-cache:/api/v1/customer/shops/${shopId}*`);
 */
export async function invalidateCache(pattern: string): Promise<number> {
  const client = getRedisClient();
  if (!client) return 0;

  try {
    // Use non-blocking SCAN instead of KEYS so Redis never stalls under load
    let cursor = "0";
    let deletedCount = 0;
    do {
      const [nextCursor, keys] = await client.scan(cursor, "MATCH", pattern, "COUNT", 100);
      cursor = nextCursor;
      if (keys.length > 0) {
        await client.del(...keys);
        deletedCount += keys.length;
      }
    } while (cursor !== "0");

    if (deletedCount > 0) {
      log.info({ pattern, count: deletedCount }, "Cache keys invalidated");
    }
    return deletedCount;
  } catch (err) {
    log.warn({ err, pattern }, "Cache invalidation failed");
    return 0;
  }
}
