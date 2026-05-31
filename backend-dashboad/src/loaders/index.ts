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

  await testDatabaseConnection();

  CronService.init();

  initQueues();

  console.info("[Loaders] ✓ All loaders initialized");
}
