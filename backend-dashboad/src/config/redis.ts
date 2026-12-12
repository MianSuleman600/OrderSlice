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
  const url = env.redis.url?.trim();
  const host = env.redis.host?.trim();
  if (!url && !host) return null;

  const options = {
    lazyConnect: true,
    connectTimeout: 5_000,
    maxRetriesPerRequest: 3,
    enableOfflineQueue: false,
  };
  let client: RedisClient | undefined;

  try {
    client = url
      ? new Redis(url, options)
      : new Redis({
          ...options,
          host,
          port: env.redis.port,
          password: env.redis.password,
        });

    let reconnectCount = 0;
    client.on("error", (err: Error) => {
      if (_client !== client || reconnectCount !== 0) return;
      log.warn({ errorType: err.name }, "Redis connection interrupted");
    });

    client.on("reconnecting", () => {
      if (_client !== client) return;
      reconnectCount++;
      if (reconnectCount === 1 || reconnectCount % 50 === 0) {
        log.info({ attempt: reconnectCount }, "Reconnecting to Redis...");
      }
    });

    client.on("ready", () => {
      reconnectCount = 0;
    });

    await client.connect();
    await client.ping();

    _client = client;
    log.info("Connected");
    return client;
  } catch (err) {
    // A failed initial connection schedules retries even after connect() rejects.
    client?.disconnect();
    const errorType = err instanceof Error ? err.name : "UnknownError";
    log.warn({ errorType }, "Redis not available — in-memory fallbacks active");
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
