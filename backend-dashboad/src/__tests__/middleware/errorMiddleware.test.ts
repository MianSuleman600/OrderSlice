import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { AppError } from "../../utils/AppError.js";

const { log } = vi.hoisted(() => ({ log: { error: vi.fn(), warn: vi.fn() } }));
vi.mock("../../config/env.js", () => ({ env: { isDev: false, monitoring: { isConfigured: false } } }));
vi.mock("../../lib/logger.js", () => ({ logger: { child: () => log } }));
import { errorMiddleware } from "../../middleware/errorMiddleware.js";

function handle(err: Error) {
  const req = { headers: {}, method: "GET", originalUrl: "/api/v1/customer/shops", get: vi.fn(), socket: {} };
  const res = { headersSent: false, status: vi.fn().mockReturnThis(), json: vi.fn(), setHeader: vi.fn() };
  errorMiddleware(err, req as unknown as Request, res as unknown as Response, vi.fn() as NextFunction);
  return res;
}

describe("error middleware", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    ["P1001", "Can't reach database server"],
    ["P2024", "Timed out fetching a new connection from the connection pool"],
    ["P2028", "Transaction API error: Unable to start a transaction in the given time."],
    ["ENOTFOUND", "getaddrinfo failed"],
    [undefined, "Connection terminated due to connection timeout"],
  ])("returns and logs 503 for %s", (code, message) => {
    const res = handle(Object.assign(new Error(message), { code }));
    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.objectContaining({ code: "DATABASE_ERROR" }) }));
    expect(res.setHeader).toHaveBeenCalledWith("Retry-After", "5");
    expect(log.error.mock.calls.at(-1)?.[0].error.statusCode).toBe(503);
  });

  it("keeps expected unauthenticated requests at 401 and warning level", () => {
    const res = handle(new AppError("Unauthorized", 401));
    expect(res.status).toHaveBeenCalledWith(401);
    expect(log.error).not.toHaveBeenCalled();
    expect(log.warn).toHaveBeenCalled();
  });

  it("does not mistake a client message containing connection for a DB outage", () => {
    const res = handle(new AppError("Invalid connection configuration", 400));
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("does not classify all transaction failures as temporary outages", () => {
    const res = handle(Object.assign(new Error("Transaction already closed"), { code: "P2028" }));
    expect(res.status).toHaveBeenCalledWith(500);
  });

  it("logs conflicts using the response status", () => {
    const res = handle(Object.assign(new Error("Duplicate"), { name: "PrismaClientKnownRequestError", code: "P2002" }));
    expect(res.status).toHaveBeenCalledWith(409);
    expect(log.warn.mock.calls.at(-1)?.[0].error.statusCode).toBe(409);
  });
});
