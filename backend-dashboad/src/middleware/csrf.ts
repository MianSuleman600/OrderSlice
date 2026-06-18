// src/middleware/csrf.ts
//
// CSRF protection via the double-submit cookie pattern.
//
// How it works:
//   1. Every GET/HEAD/OPTIONS response ensures a `csrf_token` cookie is set.
//      The cookie is NOT HttpOnly so that client-side JS can read and forward it.
//   2. Every state-changing request (POST/PATCH/PUT/DELETE) must include an
//      `x-csrf-token` header whose value equals the cookie value.
//   3. Exempt routes (webhook callbacks, payment gateway returns) are excluded
//      because those are server-to-server calls that never carry our cookies.
//
// Why this works against CSRF:
//   Cross-site requests can carry same-site cookies automatically, but the
//   attacker's page cannot READ the cookie value (Same-Origin Policy).
//   Therefore it cannot set a matching header, and our check fails.
//
// Frontend integration:
//   In every Axios apiClient, add a request interceptor:
//     config.headers['x-csrf-token'] = Cookies.get('csrf_token') ?? '';
//   (or use document.cookie to read the csrf_token value)

import type { Request, Response, NextFunction } from "express";
import { randomBytes } from "crypto";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { logger } from "../lib/logger.js";

const log = logger.child({ module: "csrf" });

const CSRF_COOKIE  = "csrf_token";
const CSRF_HEADER  = "x-csrf-token";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Routes that must bypass CSRF (payment gateway POSTs, IPN webhooks)
const EXEMPT_PREFIXES = [
  "/api/v1/webhooks/",
  "/api/v1/payments/return/",
  "/api/payments/",
  // Auth endpoints need exemption — the login form itself can't pre-fetch a token
  "/api/v1/admin/auth/",
  "/api/v1/owner/auth/",
  "/api/v1/customer/auth/",
  "/admin/auth/",
  "/owner/auth/",
  "/customer/auth/",
];

function isExempt(path: string): boolean {
  return EXEMPT_PREFIXES.some((prefix) => path.startsWith(prefix));
}

function generateToken(): string {
  return randomBytes(32).toString("hex");
}

export function csrfMiddleware(req: Request, res: Response, next: NextFunction): void {
  // Ensure a CSRF token cookie exists on safe methods
  if (SAFE_METHODS.has(req.method)) {
    let token = req.cookies?.[CSRF_COOKIE] as string | undefined;
    if (!token) {
      token = generateToken();
      res.cookie(CSRF_COOKIE, token, {
        httpOnly: false,          // Must be JS-readable
        secure:   env.isProd,
        sameSite: env.isProd ? "none" : "lax", // "none" required for cross-domain CORS
        maxAge:   24 * 60 * 60 * 1000, // 24 h
        path:     "/",
      });
    }
    // Expose the token in a response header so cross-domain frontends can read
    // it (document.cookie cannot read cookies from another domain).
    res.setHeader("X-CSRF-Token", token);
    return next();
  }

  // Exempt server-to-server callbacks
  if (isExempt(req.path)) {
    return next();
  }

  // Validate token for state-changing requests
  const cookieToken  = req.cookies?.[CSRF_COOKIE] as string | undefined;
  const headerToken  = req.headers[CSRF_HEADER] as string | undefined;

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    log.warn(
      {
        ip:        req.ip,
        path:      req.path,
        method:    req.method,
        hasCookie: !!cookieToken,
        hasHeader: !!headerToken,
        event:     "csrf_validation_failed",
        requestId: req.headers["x-request-id"],
      },
      "CSRF token mismatch",
    );
    return next(new AppError("CSRF token invalid or missing", 403));
  }

  next();
}
