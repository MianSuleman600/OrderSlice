import type { Express } from "express";
import { setupExpress }       from "./express.js";
import { setupRoutes }        from "./routes.js";
import { setupHealthRoutes }  from "./health.js";
import { testDatabaseConnection } from "./database.js";
import { CronService }        from "../services/cron.service.js";
import { runAccountDeletionRetry } from "../jobs/accountDeletionRetry.js";
import { initQueues }         from "../queues/queues.js";
import errorMiddleware        from "../middleware/errorMiddleware.js";
import { GatewayAdapterRegistry } from "../features/payments/gateway.adapter.js";
import { jazzcashAdapter } from "../features/payments/jazzcash.service.js";
import { easypaisaAdapter } from "../features/payments/easypaisa.service.js";
import { logger } from "../lib/logger.js";

const log = logger.child({ module: "loaders" });

/**
 * Synchronous setup — registers middleware, routes, error handler.
 * Call this BEFORE app.listen() so the /health endpoint is available immediately.
 */
export function setupSync(app: Express): void {
  // Register payment gateway adapters (Strategy Pattern)
  GatewayAdapterRegistry.register("jazzcash", jazzcashAdapter);
  GatewayAdapterRegistry.register("easypaisa", easypaisaAdapter);

  setupExpress(app);
  setupHealthRoutes(app);
  setupRoutes(app);
  app.use(errorMiddleware);
  log.info("Sync setup complete (routes + middleware)");
}

/**
 * Async background init — database, queues, cron.
 * Call this AFTER app.listen() so the server is already accepting requests.
 */
export async function initAsync(): Promise<void> {
  // Database
  try {
    await testDatabaseConnection();
  } catch (err) {
    log.error({ err }, "Database connection failed at startup");
  }

  // Cron
  CronService.init();

  // Run the deletion sweep once on boot as well: a crash/restart can leave
  // accounts parked in `pending_deletion`, and production should not wait for
  // the next 15-minute tick (or depend on the process staying up).
  runAccountDeletionRetry().catch((err) => {
    log.error({ err }, "Account deletion startup sweep failed");
  });

  // Queues (non-critical)
  initQueues().catch((err) => {
    log.warn({ err }, "Queue initialization failed");
  });

  log.info("Async initialization complete");
}

// Keep backward-compatible export for app.ts
export async function initLoaders(app: Express): Promise<void> {
  setupSync(app);
  await initAsync();
}
