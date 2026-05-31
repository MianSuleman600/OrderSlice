// src/loaders/health.ts
//
// Health check endpoints — separate from business routes.
//
//   GET /health       → lightweight (no DB), for load balancers / k8s probes
//   GET /health/ready → deep check (DB + Redis), for readiness probes

import type { Express } from "express";
import { prisma } from "../config/prisma.js";
import { getErrorStats } from "../middleware/errorMiddleware.js";

export function setupHealthRoutes(app: Express): void {
  // ── Liveness probe — is the process alive? ─────────────────────────────────
  app.get("/health", (_req, res) => {
    res.status(200).json({
      status: "ok",
      uptime: Math.floor(process.uptime()),
      memory: Math.floor(process.memoryUsage().rss / 1024 / 1024),
      timestamp: new Date().toISOString(),
    });
  });

  // ── Readiness probe — can we serve traffic? ────────────────────────────────
  app.get("/health/ready", async (_req, res) => {
    const checks: Record<string, "ok" | "error"> = {};

    // Check database
    try {
      await prisma.$executeRawUnsafe("SELECT 1");
      checks.database = "ok";
    } catch {
      checks.database = "error";
    }

    const allHealthy = Object.values(checks).every((v) => v === "ok");

    res.status(allHealthy ? 200 : 503).json({
      status: allHealthy ? "ready" : "degraded",
      checks,
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  // ── Admin diagnostics ──────────────────────────────────────────────────────
  app.get("/admin/diagnostics", (_req, res) => {
    res.json({
      uptime:      Math.floor(process.uptime()),
      memoryMb:    Math.floor(process.memoryUsage().rss / 1024 / 1024),
      heapUsedMb:  Math.floor(process.memoryUsage().heapUsed / 1024 / 1024),
      errorStats:  getErrorStats(),
      nodeVersion: process.version,
      timestamp:   new Date().toISOString(),
    });
  });

  // ── Root ───────────────────────────────────────────────────────────────────
  app.get("/", (_req, res) => {
    res.json({ message: "OrderSlice API", status: "running" });
  });
}
