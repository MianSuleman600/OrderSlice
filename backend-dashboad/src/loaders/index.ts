import type { Express } from "express";
import { setupExpress }       from "./express.js";
import { setupRoutes }        from "./routes.js";
import { setupHealthRoutes }  from "./health.js";
import { testDatabaseConnection } from "./database.js";
import { CronService }        from "../services/cron.service.js";
import { initQueues }         from "../queues/queues.js";
import errorMiddleware        from "../middleware/errorMiddleware.js";

export async function initLoaders(app: Express): Promise<void> {
  setupExpress(app);

  setupHealthRoutes(app);

  setupRoutes(app);

  app.use(errorMiddleware);

  // Run DB and queue init — but don't let them block server startup
  // If they fail, the server still starts (health endpoint will catch it)
  try {
    await testDatabaseConnection();
  } catch (err) {
    console.error("[Loaders] ✗ Database connection failed at startup:", err);
    // Don't throw — let server start so Railway proxy can connect
  }

  // Queue init is non-critical — run in background
  initQueues().catch((err) => {
    console.warn("[Loaders] ⚠ Queue initialization failed:", err);
  });

  CronService.init();

  console.info("[Loaders] ✓ All loaders initialized");
}

