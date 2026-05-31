import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.js";
import { env } from "./env.js";
import pg from "pg";

const { Pool } = pg;

const pool = new Pool({
  connectionString: env.database.directUrl ?? env.database.url,
  max: 10,
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 30000,
});

const adapter = new PrismaPg(pool);

declare global {
  var __prisma: PrismaClient | undefined;
}

export const prisma: PrismaClient =
  global.__prisma ??
  new PrismaClient({
    adapter,
    log: env.isDev ? ["query", "warn", "error"] : ["error"],
    transactionOptions: {
      maxWait: 10000,
      timeout: 30000,
    },
  });

if (!env.isProd) {
  global.__prisma = prisma;
}