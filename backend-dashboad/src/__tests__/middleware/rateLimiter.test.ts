// Rate limiter tests
// Verifies per-endpoint bucketing, limit enforcement, and fail-open behavior.

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import express, { type Express, type Request } from "express";
import request from "supertest";
import { rateLimiter, teardownRateLimiter } from "../../middleware/rateLimiter.js";

function makeApp(options?: { max?: number; windowMs?: number }): Express {
  const app = express();

  // Inject a fake shopId so keyBy: "shopId" can resolve it
  app.use((req: Request, _res, next) => {
    req.shopId = "shop-test-001";
    next();
  });

  const limiter = rateLimiter({
    max:      options?.max      ?? 3,
    windowMs: options?.windowMs ?? 10_000,
    keyBy:    "shopId",
    message:  "Too many requests",
  });

  app.get("/api/v1/orders",  limiter, (_req, res) => res.json({ ok: true }));
  app.post("/api/v1/orders", limiter, (_req, res) => res.json({ ok: true }));

  return app;
}

describe("rateLimiter middleware", () => {
  afterEach(() => {
    teardownRateLimiter();
  });

  it("allows requests under the limit", async () => {
    const app = makeApp({ max: 5 });
    for (let i = 0; i < 5; i++) {
      const res = await request(app).get("/api/v1/orders");
      expect(res.status).toBe(200);
    }
  });

  it("blocks the request that exceeds the limit", async () => {
    const app = makeApp({ max: 3 });
    for (let i = 0; i < 3; i++) {
      await request(app).get("/api/v1/orders");
    }
    const res = await request(app).get("/api/v1/orders");
    expect(res.status).toBe(429);
  });

  it("sets standard rate-limit response headers", async () => {
    const app = makeApp({ max: 10 });
    const res = await request(app).get("/api/v1/orders");
    expect(res.headers["x-ratelimit-limit"]).toBeDefined();
    expect(res.headers["x-ratelimit-remaining"]).toBeDefined();
    expect(res.headers["x-ratelimit-reset"]).toBeDefined();
  });

  it("different HTTP methods have independent buckets", async () => {
    // POST and GET are different route fingerprints → separate counters
    const app = makeApp({ max: 2 });
    await request(app).get("/api/v1/orders");
    await request(app).get("/api/v1/orders");
    const getBlocked = await request(app).get("/api/v1/orders");
    expect(getBlocked.status).toBe(429);

    // POST bucket is still fresh
    const postOk = await request(app).post("/api/v1/orders");
    expect(postOk.status).toBe(200);
  });

  it("skips limit when identifier is missing (fails open)", async () => {
    // No shopId injected — identifier resolves to undefined → limiter skips
    const app = express();
    const limiter = rateLimiter({ max: 1, windowMs: 10_000, keyBy: "shopId", message: "Blocked" });
    app.get("/test", limiter, (_req, res) => res.json({ ok: true }));

    for (let i = 0; i < 5; i++) {
      const res = await request(app).get("/test");
      expect(res.status).toBe(200);
    }
  });

  it("sets Retry-After header when blocked", async () => {
    const app = makeApp({ max: 1 });
    await request(app).get("/api/v1/orders");
    const res = await request(app).get("/api/v1/orders");
    expect(res.status).toBe(429);
    expect(Number(res.headers["retry-after"])).toBeGreaterThan(0);
  });
});
