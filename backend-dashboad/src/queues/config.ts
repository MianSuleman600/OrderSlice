// src/queues/config.ts
//
// Redis connection and default BullMQ options for all queues.
// Falls back gracefully if Redis is not available.

import { env } from "../config/env.js";

// ── Connection config ────────────────────────────────────────────────────────
// BullMQ needs an ioredis-compatible connection object.
// We export the config here; the actual Redis instance is created lazily
// in queues.ts only when Redis is actually available.

export const redisConnection = {
  host:                env.redis.host,
  port:                env.redis.port,
  password:            env.redis.password || undefined,
  maxRetriesPerRequest: null as null,  // Required by BullMQ
};

export const defaultQueueOptions = {
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type:  "exponential" as const,
      delay: 2_000,
    },
    removeOnComplete: {
      age:   24 * 3600,  // 24 hours
      count: 1000,
    },
    removeOnFail: {
      age: 7 * 24 * 3600,  // 7 days
    },
  },
};
