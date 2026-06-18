// server.ts — entry point (tsx watch will reload all modules when this file changes)
//
// Handles SIGINT (Ctrl+C) and SIGTERM (Docker/k8s stop) to:
//   1. Stop accepting new connections
//   2. Wait for in-flight requests to complete (30 s timeout)
//   3. Close database connections
//   4. Exit cleanly

process.stdout.write("[BOOT] Process started\n");

process.on("uncaughtException", (err) => {
  const isRedisError = err?.message?.includes("ECONNREFUSED") || err?.message?.includes("Redis") || String(err).includes("Redis");
  if (isRedisError) {
    process.stdout.write("[BOOT] Ignored uncaught Redis/network error: " + (err?.message ?? err) + "\n");
    return;
  }
  process.stderr.write("[FATAL] Uncaught exception: " + (err?.stack ?? err) + "\n");
  process.exit(1);
});
process.on("unhandledRejection", (reason) => {
  const msg = String(reason);
  const isRedisError = msg.includes("ECONNREFUSED") || msg.includes("Redis")
    || msg.includes("Stream isn't writeable") || msg.includes("enableOfflineQueue");
  if (isRedisError) {
    process.stdout.write("[BOOT] Ignored unhandled Redis/network rejection: " + reason + "\n");
    return;
  }
  process.stderr.write("[FATAL] Unhandled rejection: " + reason + "\n");
  process.exit(1);
});

import "dotenv/config";
import * as Sentry from "@sentry/node";
import app from "./app.js";
import { setupSync, initAsync } from "./src/loaders/index.js";
import { env } from "./src/config/env.js";
import { prisma } from "./src/config/prisma.js";
import { initSocketServer } from "./src/core/realtime/socketServer.js";
import { initRedis, closeRedis } from "./src/config/redis.js";
import { configureRateLimiterRedis } from "./src/middleware/rateLimiter.js";

// Initialize Sentry before anything else so it can instrument all subsequent imports
if (env.monitoring.sentryDsn) {
  Sentry.init({
    dsn:              env.monitoring.sentryDsn,
    environment:      env.nodeEnv,
    tracesSampleRate: env.isProd ? 0.05 : 1.0,
    integrations:     [Sentry.httpIntegration(), Sentry.expressIntegration()],
  });
  console.info("[Sentry] ✓ Error tracking initialized");
}

const SHUTDOWN_TIMEOUT_MS = 30_000;

async function start(): Promise<void> {
  // 1. Sync setup — routes + middleware (instant, no I/O)
  setupSync(app);

  // 2. Start listening IMMEDIATELY so Railway's healthcheck can connect
  const host = "0.0.0.0";
  // FORCE process.env.PORT to take absolute priority
  const port = Number(process.env.PORT || env.port || 4000); 

  const server = app.listen(port, host, () => {
    console.info(`[Server] ✓ Listening on http://${host}:${port}`);
    console.info(`[Server]   Environment: ${env.nodeEnv}`);
    console.info(`[Server]   Health:      http://${host}:${port}/health`);
    console.info(`[Server]   API Docs:    http://${host}:${port}/api-docs`);
  });

  // Initialize Redis before Socket.io so the adapter is ready when clients connect
  const redisClient = await initRedis();
  if (redisClient) {
    configureRateLimiterRedis(redisClient);
  }

  initSocketServer(server);

  // 3. Async init in background — DB, Cron, Queues (doesn't block requests)
  initAsync().catch((err) => {
    console.error("[Server] ⚠ Background initialization error:", err);
  });

  // ── Graceful shutdown ──────────────────────────────────────────────────────

  let isShuttingDown = false;

  const shutdown = async (signal: string): Promise<void> => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    console.info(`\n[Server] ${signal} received — starting graceful shutdown...`);

    // 1. Stop accepting new connections
    server.close(() => {
      console.info("[Server] ✓ HTTP server closed (no new connections)");
    });

    // 2. Give in-flight requests time to finish
    const forceTimer = setTimeout(() => {
      console.warn("[Server] ✗ Shutdown timeout — forcing exit");
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceTimer.unref();

    try {
      // 3. Close database and Redis connections
      await prisma.$disconnect();
      console.info("[Server] ✓ Database disconnected");
      await closeRedis();
    } catch (err) {
      console.error("[Server] ✗ Error during shutdown:", err);
    }

    clearTimeout(forceTimer);
    console.info("[Server] ✓ Graceful shutdown complete");
    process.exit(0);
  };

  process.on("SIGINT",  () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  // Catch unhandled rejections — log and exit (don't let the process limp along)
  process.on("unhandledRejection", (reason) => {
    const msg = String(reason);
    const isRedisError = msg.includes("ECONNREFUSED") || msg.includes("Redis")
      || msg.includes("Stream isn't writeable") || msg.includes("enableOfflineQueue");
    if (isRedisError) {
      console.warn("[Server] Ignored background Redis/network rejection:", reason);
      return;
    }
    console.error("[Server] Unhandled rejection:", reason);
    shutdown("UNHANDLED_REJECTION");
  });

  process.on("uncaughtException", (err) => {
    const isRedisError = err?.message?.includes("ECONNREFUSED") || err?.message?.includes("Redis") || String(err).includes("Redis");
    if (isRedisError) {
      console.warn("[Server] Ignored background Redis/network error:", err.message);
      return;
    }
    console.error("[Server] Uncaught exception:", err);
    shutdown("UNCAUGHT_EXCEPTION");
  });
}

start().catch((err) => {
  console.error("[Server] ✗ Failed to start:", err);
  process.exit(1);
});
