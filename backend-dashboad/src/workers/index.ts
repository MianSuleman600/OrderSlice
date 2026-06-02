import { Worker } from "bullmq";
import { redisConnection } from "../queues/config.js";
import type { OrderQueueJob, MaintenanceQueueJob, InventoryQueueJob } from "../queues/types.js";
import { processOrderAutoCancel, processInventoryAlertSync } from "./orderWorker.js";
import { processNotificationCleanup, processStaleReservationCleanup } from "./maintenanceWorker.js";

let workers: Worker[] = [];

export async function startWorkers(): Promise<void> {
  try {
    const orderWorker = new Worker<OrderQueueJob>(
      "orders",
      async (job) => {
        const data = job.data;
        switch (data.type) {
          case "order_auto_cancel":
            await processOrderAutoCancel(data.shopId, data.orderId, data.timeoutMinutes);
            break;
        }
      },
      { connection: redisConnection },
    );

    const inventoryWorker = new Worker<InventoryQueueJob>(
      "inventory",
      async (job) => {
        const data = job.data;
        switch (data.type) {
          case "inventory_alert_sync":
            await processInventoryAlertSync(data.shopId);
            break;
        }
      },
      { connection: redisConnection },
    );

    const maintenanceWorker = new Worker<MaintenanceQueueJob>(
      "maintenance",
      async (job) => {
        const data = job.data;
        switch (data.type) {
          case "notification_cleanup":
            await processNotificationCleanup(data.olderThanDays, data.shopId);
            break;
          case "stale_reservation_cleanup":
            await processStaleReservationCleanup();
            break;
        }
      },
      { connection: redisConnection },
    );

    workers = [orderWorker, inventoryWorker, maintenanceWorker];

    // Prevent unhandled error events from crashing the process when Redis goes down
    workers.forEach((w) => {
      w.on("error", (err) => {
        console.warn(`[Worker:${w.name}] Redis connection error:`, err.message);
      });
    });

    await Promise.all(workers.map((w) => w.waitUntilReady()));
    console.info("[Workers] ✓ Queue workers registered and ready");
  } catch (err) {
    console.info("[Workers] Queue workers unavailable (Redis may be down):", (err as Error)?.message);
  }
}

export async function stopWorkers(): Promise<void> {
  await Promise.all(workers.map((w) => w.close()));
  workers = [];
}

export function areWorkersRunning(): boolean {
  return workers.length > 0;
}
