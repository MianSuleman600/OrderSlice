import type {
  OrderQueueJob,
  ReportQueueJob,
  InventoryQueueJob,
  MaintenanceQueueJob,
} from "./types.js";

export interface QueueLike<T> {
  add(name: string, data: T, opts?: Record<string, unknown>): Promise<unknown>;
}

class NoopQueue<T> implements QueueLike<T> {
  private readonly queueName: string;
  constructor(name: string) {
    this.queueName = name;
  }

  async add(name: string, _data: T): Promise<null> {
    console.warn(`[Queue:${this.queueName}] Redis unavailable — job "${name}" skipped`);
    return null;
  }
}

export let orderQueue:       QueueLike<OrderQueueJob>       = new NoopQueue("orders");
export let reportQueue:      QueueLike<ReportQueueJob>      = new NoopQueue("reports");
export let inventoryQueue:   QueueLike<InventoryQueueJob>   = new NoopQueue("inventory");
export let maintenanceQueue: QueueLike<MaintenanceQueueJob> = new NoopQueue("maintenance");

let queuesReady = false;

export async function initQueues(): Promise<void> {
  try {
    const bullmqId  = "bullmq";
    const bullmqModule  = await import(/* webpackIgnore: true */ bullmqId).catch(() => null) as Record<string, any> | null;
    const ioredisModule = await import("ioredis").catch(() => null);
    const configModule  = await import("./config.js");

    if (!bullmqModule || !ioredisModule) {
      console.warn("[Queues] ⚠ BullMQ/ioredis not installed — background jobs disabled");
      return;
    }

    const { redisConnection, defaultQueueOptions } = configModule;

    const Redis = (ioredisModule as any).default ?? ioredisModule;

    // Use REDIS_URL directly if available, otherwise use parsed connection config
    const { env: envConfig } = await import("../config/env.js");
    const testConnOpts = envConfig.redis.url
      ? envConfig.redis.url
      : {
          ...redisConnection,
          lazyConnect:          true,
          connectTimeout:       3_000,
          maxRetriesPerRequest: 1,
        };

    const testClient = new Redis(testConnOpts, {
      lazyConnect:          true,
      connectTimeout:       3_000,
      maxRetriesPerRequest: 1,
    }) as { connect: () => Promise<void>; ping: () => Promise<string>; quit: () => Promise<void>; on: (e: string, h: (...a: any[]) => void) => void };

    // Silence unhandled error events on the probe client — failure is expected when Redis is absent
    (testClient as any).on("error", () => {});

    try {
      await testClient.connect();
      await testClient.ping();
      await testClient.quit();
    } catch {
      console.warn("[Queues] ⚠ Redis unavailable — using in-process fallback");
      return;
    }

    const opts = { connection: redisConnection, ...defaultQueueOptions };
    const { Queue } = bullmqModule;

    orderQueue       = new Queue("orders", opts) as unknown as QueueLike<OrderQueueJob>;
    reportQueue      = new Queue("reports", opts) as unknown as QueueLike<ReportQueueJob>;
    inventoryQueue   = new Queue("inventory", opts) as unknown as QueueLike<InventoryQueueJob>;
    maintenanceQueue = new Queue("maintenance", opts) as unknown as QueueLike<MaintenanceQueueJob>;

    // Prevent unhandled error events from crashing the process when Redis goes down
    (orderQueue as any).on?.("error", (err: Error) => console.warn("[Queue:orders] Redis error:", err.message));
    (reportQueue as any).on?.("error", (err: Error) => console.warn("[Queue:reports] Redis error:", err.message));
    (inventoryQueue as any).on?.("error", (err: Error) => console.warn("[Queue:inventory] Redis error:", err.message));
    (maintenanceQueue as any).on?.("error", (err: Error) => console.warn("[Queue:maintenance] Redis error:", err.message));

    queuesReady = true;
    console.info("[Queues] ✓ Redis connected — background jobs enabled");

    const { startWorkers } = await import("../workers/index.js");
    await startWorkers();
  } catch (err) {
    console.warn("[Queues] ⚠ Queue initialization failed — using fallback:", err);
  }
}

export function areQueuesReady(): boolean {
  return queuesReady;
}
