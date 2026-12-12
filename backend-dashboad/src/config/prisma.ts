import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.js";
import { env } from "./env.js";
import pg from "pg";

const { Pool } = pg;

// Runtime traffic always uses DATABASE_URL. DIRECT_URL is reserved for
// migrations and may not be reachable from the application's network.
const connectionString = env.database.url;

const pool = new Pool({
  connectionString,
  max: 10,
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 30000,
  ssl: env.isProd ? { rejectUnauthorized: false } : undefined,
});

const adapter = new PrismaPg(pool);

declare global {
  var __prisma: PrismaClient | undefined;
}

export const prisma: PrismaClient =
  global.__prisma ??
  new PrismaClient({
    adapter,
    omit: { order: { idempotencyFingerprint: true } },
    log: env.isDev && process.env.PRISMA_LOG_QUERIES === "true"
      ? ["query", "warn", "error"]
      : env.isDev ? ["warn", "error"] : ["error"],
    transactionOptions: {
      maxWait: 10000,
      timeout: 30000,
    },
  });

if (!env.isProd) {
  global.__prisma = prisma;
}
