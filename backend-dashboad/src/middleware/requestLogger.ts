// src/middleware/requestLogger.ts
//
// Logs every request with method, path, status, and duration.
// Uses the structured logger for consistent output format.

import type { Request, Response, NextFunction } from "express";
import { logger } from "../lib/logger.js";

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();

  res.on("finish", () => {
    const duration = Date.now() - start;
    const level    = res.statusCode >= 500 ? "error"
                   : res.statusCode >= 400 ? "warn"
                   : "info";

    logger[level]({
      method:   req.method,
      path:     req.originalUrl,
      status:   res.statusCode,
      duration: `${duration}ms`,
      ip:       (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ?? req.socket?.remoteAddress,
      userId:   req.user?.id,
    }, `${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
  });

  next();
}
