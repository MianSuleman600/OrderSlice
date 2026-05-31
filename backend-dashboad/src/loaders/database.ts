// src/loaders/database.ts
//
// Tests the database connection at startup.
// Fails fast with a clear error if the DB is unreachable.

import { prisma } from "../config/prisma.js";

export async function testDatabaseConnection(): Promise<void> {
  try {
    await prisma.$executeRawUnsafe("SELECT 1");
    console.info("[Database] ✓ Connection established");
  } catch (err) {
    console.error("[Database] ✗ Connection failed:", err);
    throw new Error("Database connection failed — check DATABASE_URL");
  }
}
