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
import { env } from "../config/env.js";

// ── Error frequency tracker ──────────────────────────────────────────────────

interface ErrorDetails {
  timestamp: string;
  method:    string;
  url:       string;
  userAgent: string | undefined;
  ip:        string | undefined;
  userId:    string | undefined;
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

    if (count > 10) {
      console.error(`[ErrorHandler] CRITICAL — high-frequency error (${count}x):`, details);
    } else if (count > 5) {
      console.warn(`[ErrorHandler] WARNING — repeated error (${count}x):`, details);
    } else {
      console.error("[ErrorHandler] Error:", details);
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

// ── Main error handler ───────────────────────────────────────────────────────

export const errorMiddleware = (
  err:  Error,
  req:  Request,
  res:  Response,
  _next: NextFunction,
): void => {
  // Extract status code from various error shapes
  const errAny = err as unknown as Record<string, unknown>;
  const statusCode = err instanceof AppError
    ? err.statusCode
    : (errAny.statusCode as number | undefined)
      ?? (errAny.status as number | undefined)
      ?? 500;

  const errCode = errAny.code as string | undefined;

  // Build structured log entry
  const details: ErrorDetails = {
    timestamp: new Date().toISOString(),
    method:    req.method,
    url:       req.originalUrl,
    userAgent: req.get("User-Agent"),
    ip:        (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ?? req.socket?.remoteAddress,
    userId:    req.user?.id,
    error: {
      name:       err.name ?? "UnknownError",
      message:    err.message ?? "An unknown error occurred",
      stack:      env.isDev ? err.stack : undefined,
      code:       errCode,
      statusCode,
    },
  };

  ErrorLogger.logError(details);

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
  if (err.message?.includes("connection") || errCode === "ECONNREFUSED") {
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