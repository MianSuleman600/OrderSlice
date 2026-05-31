// src/middleware/timeout.ts
//
// Request timeout middleware — kills dangling requests before they hold
// connections open indefinitely.  Default 30 s, configurable per-route.
//
// Usage:
//   app.use(requestTimeout());                  // 30 s globally
//   router.post("/import", requestTimeout(120_000), handler);  // 2 min

import type { Request, Response, NextFunction } from "express";

export function requestTimeout(timeoutMs = 30_000) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const timer = setTimeout(() => {
      if (!res.headersSent) {
        res.status(408).json({
          success: false,
          status:  "error",
          code:    "TIMEOUT",
          message: "The request took too long to process",
        });
      }
    }, timeoutMs);

    // Clear when response finishes — prevents leaked timers
    res.on("finish", () => clearTimeout(timer));
    res.on("close",  () => clearTimeout(timer));

    next();
  };
}
