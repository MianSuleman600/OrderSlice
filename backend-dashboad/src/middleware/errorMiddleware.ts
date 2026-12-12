// src/middleware/errorMiddleware.ts
//
// Production-grade global error handler inspired by Simplora's ErrorLogger.
//
// Features:
//  • Error frequency tracking (detects DDoS / attack patterns)
//  • Differentiated responses for Zod, Prisma, DB connection, circuit-breaker
//  • Stack traces only in development
//  • Structured JSON error responses with machine-readable codes
//  • Operational vs. programming error distinction

import type { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError.js";
import { logRequestUrl } from "../utils/logRequestUrl.js";
import { env } from "../config/env.js";
import { logger } from "../lib/logger.js";

const log = logger.child({ module: "error-handler" });

// Lazy Sentry capture — only fires if SENTRY_DSN is set
async function captureToSentry(err: Error, req: Request): Promise<void> {
  if (!env.monitoring.isConfigured) return;
  try {
    const Sentry = await import("@sentry/node");
    Sentry.captureException(err, {
      extra: {
        method:    req.method,
        url:       logRequestUrl(req.originalUrl),
        requestId: req.headers["x-request-id"],
        userId:    req.user?.id,
      },
    });
  } catch {
    // Sentry failure must never break the error response
  }
}

// ── Error frequency tracker ──────────────────────────────────────────────────

interface ErrorDetails {
  timestamp:  string;
  requestId:  string | undefined;
  method:     string;
  url:        string;
  userAgent:  string | undefined;
  ip:         string | undefined;
  userId:     string | undefined;
  error: {
    name:       string;
    message:    string;
    stack:      string | undefined;
    code:       string | undefined;
    statusCode: number;
  };
}

class ErrorLogger {
  private static errorCounts = new Map<string, number>();
  private static lastResetTime = Date.now();
  private static readonly RESET_INTERVAL = 60_000; // 1 minute

  static logError(details: ErrorDetails): void {
    const now = Date.now();

    if (now - this.lastResetTime > this.RESET_INTERVAL) {
      this.errorCounts.clear();
      this.lastResetTime = now;
    }

    const errorKey = `${details.error.name}:${details.url}`;
    const count = (this.errorCounts.get(errorKey) ?? 0) + 1;
    this.errorCounts.set(errorKey, count);

    if (details.error.statusCode < 500) {
      log.warn({ ...details, frequency: count }, "Request rejected");
      return;
    }

    if (count > 10) {
      log.error({ ...details, frequency: count }, "CRITICAL — high-frequency error");
    } else if (count > 5) {
      log.warn({ ...details, frequency: count }, "Repeated error pattern detected");
    } else {
      log.error(details as unknown as Record<string, unknown>, "Request error");
    }
  }

  static getStats() {
    return {
      errorCounts: Object.fromEntries(this.errorCounts),
      lastReset:   new Date(this.lastResetTime).toISOString(),
    };
  }
}

export function getErrorStats() {
  return ErrorLogger.getStats();
}

function isDatabaseUnavailable(err: Error, code: string | undefined): boolean {
  if (err instanceof AppError) return false;
  if (["P1001", "P1002", "P1008", "P1017", "P2024"].includes(code ?? "")) return true;
  if (code === "P2028") {
    return /unable to start a transaction in the given time/i.test(err.message);
  }
  // pg/adapter connection failures do not always carry a Prisma error code.
  return /connection terminated|connection timeout|connection terminated unexpectedly|can't reach database server|timeout exceeded when trying to connect/i.test(err.message)
    || ["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "ENOTFOUND", "EAI_AGAIN", "53300", "57P01", "57P02", "57P03"].includes(code ?? "");
}

// ── Main error handler ───────────────────────────────────────────────────────

export const errorMiddleware = (
  err:  Error,
  req:  Request,
  res:  Response,
  _next: NextFunction,
): void => {
  // Extract status code from various error shapes
  const errAny = err as unknown as Record<string, unknown>;
  const originalStatusCode = err instanceof AppError
    ? err.statusCode
    : (errAny.statusCode as number | undefined)
      ?? (errAny.status as number | undefined)
      ?? 500;

  const errCode = errAny.code as string | undefined;
  const databaseUnavailable = isDatabaseUnavailable(err, errCode);
  const statusCode = databaseUnavailable ? 503
    : err.name === "ZodError" ? 400
    : err.name === "PrismaClientKnownRequestError" && errCode === "P2002" ? 409
    : err.name === "PrismaClientKnownRequestError" && errCode === "P2003" ? 400
    : err.name === "PrismaClientKnownRequestError" && errCode === "P2025" ? 404
    : originalStatusCode;

  // Build structured log entry
  const details: ErrorDetails = {
    timestamp:  new Date().toISOString(),
    requestId:  req.headers["x-request-id"] as string | undefined,
    method:     req.method,
    url:        logRequestUrl(req.originalUrl),
    userAgent:  req.get("User-Agent"),
    ip:         (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ?? req.socket?.remoteAddress,
    userId:     req.user?.id,
    error: {
      name:       err.name ?? "UnknownError",
      message:    err.message ?? "An unknown error occurred",
      stack:      env.isDev && statusCode >= 500 ? err.stack : undefined,
      code:       errCode,
      statusCode,
    },
  };

  ErrorLogger.logError(details);

  // Capture unhandled/server errors in Sentry (not client 4xx mistakes)
  if (statusCode >= 500) {
    void captureToSentry(err, req);
  }

  // ── Already sent headers? Nothing we can do ──────────────────────────────
  if (res.headersSent) return;

  // ── Helper: structured error response ────────────────────────────────────
  function sendError(status: number, code: string, message: string, details?: unknown) {
    const body: Record<string, unknown> = {
      success: false,
      error: { message, code },
    };
    if (details) (body.error as Record<string, unknown>).details = details;
    if (env.isDev && err.stack) (body.error as Record<string, unknown>).stack = err.stack;
    res.status(status).json(body);
  }

  // ── Circuit breaker ──────────────────────────────────────────────────────
  if (err.message?.includes("circuit breaker")) {
    sendError(503, "SERVICE_UNAVAILABLE", "Service temporarily unavailable. Please try again in 30 seconds.", { retryAfter: 30 });
    return;
  }

  // ── DB connection errors ─────────────────────────────────────────────────
  if (databaseUnavailable) {
    res.setHeader("Retry-After", "5");
    sendError(503, "DATABASE_ERROR", "Service temporarily unavailable. Our database is experiencing connectivity issues.");
    return;
  }

  // ── Our custom AppError instances ────────────────────────────────────────
  if (err instanceof AppError) {
    sendError(err.statusCode, err.code ?? "APP_ERROR", err.message);
    return;
  }

  // ── Zod validation errors ────────────────────────────────────────────────
  if (err.name === "ZodError") {
    sendError(400, "VALIDATION_ERROR", "Invalid request data. Please check your inputs and try again.");
    return;
  }

  // ── Prisma known request errors ──────────────────────────────────────────
  if (err.name === "PrismaClientKnownRequestError") {
    const prismaCode = errCode;
    if (prismaCode === "P2002") {
      sendError(409, "CONFLICT", "This resource already exists. Please use a different value.");
      return;
    }
    if (prismaCode === "P2003") {
      sendError(400, "INVALID_REFERENCE", "Referenced resource does not exist. Please check your reference.");
      return;
    }
    if (prismaCode === "P2025") {
      sendError(404, "NOT_FOUND", "The requested record was not found. It may have been deleted.");
      return;
    }
  }

  // ── Status-based fallbacks ───────────────────────────────────────────────
  if (statusCode === 401) {
    sendError(401, "AUTHENTICATION_ERROR", "Please log in to continue. Your session may have expired.");
    return;
  }

  if (statusCode === 403) {
    sendError(403, "AUTHORIZATION_ERROR", "You do not have permission to access this resource. Contact support if you believe this is an error.");
    return;
  }

  if (statusCode === 429) {
    sendError(429, "RATE_LIMIT", "Too many requests. Please wait a moment before trying again.");
    return;
  }

  // ── Generic server error ─────────────────────────────────────────────────
  sendError(
    statusCode,
    "INTERNAL_ERROR",
    env.isDev ? err.message : "Something went wrong on our end. Our team has been notified.",
  );
};

export default errorMiddleware;
