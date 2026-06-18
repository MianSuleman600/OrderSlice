// CSRF middleware tests
// Verifies the double-submit cookie pattern implementation.

import { describe, it, expect, vi, beforeEach } from "vitest";
import express, { type Express } from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import type { AppError } from "../../utils/AppError.js";

// Mock env before importing middleware
vi.mock("../../config/env.js", () => ({
  env: {
    isProd: false,
    cors: { origins: [] },
    redis: { url: null, host: "localhost", port: 6379, password: undefined },
    monitoring: { sentryDsn: null },
    isDev: true,
    nodeEnv: "test",
  },
}));

// Import after mocks
const { csrfMiddleware } = await import("../../middleware/csrf.js");

function makeApp(): Express {
  const app = express();
  app.use(cookieParser());
  app.use(csrfMiddleware);

  app.get("/ping",  (_req, res) => res.json({ ok: true }));
  app.post("/data", (_req, res) => res.json({ ok: true }));
  app.post("/api/v1/customer/auth/login", (_req, res) => res.json({ ok: true }));
  app.post("/api/v1/webhooks/jazzcash", (_req, res) => res.json({ ok: true }));

  // Error handler: AppError uses statusCode (not status)
  app.use((err: AppError, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(err.statusCode ?? 500).json({ error: err.message });
  });

  return app;
}

describe("csrfMiddleware", () => {
  let app: Express;

  beforeEach(() => {
    app = makeApp();
  });

  // ── GET requests ────────────────────────────────────────────────────────────

  it("GET: sets csrf_token cookie when missing", async () => {
    const res = await request(app).get("/ping");
    expect(res.status).toBe(200);
    const cookie = res.headers["set-cookie"] as string[] | undefined;
    expect(cookie?.some((c) => c.startsWith("csrf_token="))).toBe(true);
  });

  it("GET: does not overwrite existing csrf_token cookie", async () => {
    const res = await request(app)
      .get("/ping")
      .set("Cookie", "csrf_token=existing-token");
    expect(res.status).toBe(200);
    const setCookieHeader = res.headers["set-cookie"] as string[] | undefined;
    const csrfSet = setCookieHeader?.filter((c: string) => c.startsWith("csrf_token="));
    expect(csrfSet?.length ?? 0).toBe(0);
  });

  // ── POST without token ──────────────────────────────────────────────────────

  it("POST: rejects when no csrf_token cookie", async () => {
    const res = await request(app).post("/data").send({});
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/CSRF/i);
  });

  it("POST: rejects when cookie present but header missing", async () => {
    const res = await request(app)
      .post("/data")
      .set("Cookie", "csrf_token=abc123")
      .send({});
    expect(res.status).toBe(403);
  });

  it("POST: rejects when cookie and header don't match", async () => {
    const res = await request(app)
      .post("/data")
      .set("Cookie", "csrf_token=abc123")
      .set("x-csrf-token", "wrong-token")
      .send({});
    expect(res.status).toBe(403);
  });

  // ── POST with valid token ───────────────────────────────────────────────────

  it("POST: passes when cookie and header match", async () => {
    const token = "valid-test-token-32chars-longxxx";
    const res = await request(app)
      .post("/data")
      .set("Cookie", `csrf_token=${token}`)
      .set("x-csrf-token", token)
      .send({});
    expect(res.status).toBe(200);
  });

  // ── Exempt paths ────────────────────────────────────────────────────────────

  it("POST to auth login: bypasses CSRF check", async () => {
    const res = await request(app)
      .post("/api/v1/customer/auth/login")
      .send({ email: "test@example.com", password: "pass" });
    expect(res.status).toBe(200);
  });

  it("POST to webhook: bypasses CSRF check", async () => {
    const res = await request(app)
      .post("/api/v1/webhooks/jazzcash")
      .send({ payload: "data" });
    expect(res.status).toBe(200);
  });
});
