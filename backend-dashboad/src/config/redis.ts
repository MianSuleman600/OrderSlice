// src/config/redis.ts
//
// Shared ioredis singleton used by:
//   • Rate limiter  (distributed counters across instances)
//   • Socket.io     (Redis pub/sub adapter for multi-instance WebSocket broadcast)
//   • Future: response caching
//
// Graceful degradation: if Redis is unreachable at startup, returns null and
// all consumers fall back to their in-process alternatives.

import { Redis } from "ioredis";
import { env } from "./env.js";
import { logger } from "../lib/logger.js";

const log = logger.child({ module: "redis" });

export type RedisClient = Redis;

let _client: RedisClient | null = null;

export async function initRedis(): Promise<RedisClient | null> {
  try {
    const client: RedisClient = env.redis.url
      ? new Redis(env.redis.url, {
          lazyConnect:          true,
          connectTimeout:       5_000,
          maxRetriesPerRequest: 3,
          enableOfflineQueue:   false,
        })
      : new Redis({
          host:                 env.redis.host,
          port:                 env.redis.port,
          password:             env.redis.password,
          lazyConnect:          true,
          connectTimeout:       5_000,
          maxRetriesPerRequest: 3,
          enableOfflineQueue:   false,
        });

    let reconnectCount = 0;
    client.on("error", (err: Error) => {
      // AggregateError (ioredis multi-host) has empty .message — check name and String() too
      const msg = err?.message || String(err);
      if (
        err?.name !== "AggregateError" &&
        msg !== "AggregateError" &&
        msg !== "[object AggregateError]" &&
        !msg.includes("ECONNREFUSED") &&
        !msg.includes("ETIMEDOUT")
      ) {
        log.error({ err: msg }, "Redis error");
      }
    });

    client.on("reconnecting", () => {
      reconnectCount++;
      // Log first attempt + every 50th to avoid flooding in dev with no Redis
      if (reconnectCount === 1 || reconnectCount % 50 === 0) {
        log.info({ attempt: reconnectCount }, "Reconnecting to Redis...");
      }
    });

    await client.connect();
    await client.ping();

    _client = client;
    log.info("Connected");
    return client;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    log.warn({ msg }, "Redis not available — in-memory fallbacks active");
    return null;
  }
}

export function getRedisClient(): RedisClient | null {
  return _client;
}

export async function closeRedis(): Promise<void> {
  if (_client) {
    try {
      await _client.quit();
    } catch {
      _client.disconnect();
    }
    _client = null;
    log.info("Connection closed");
  }
}
