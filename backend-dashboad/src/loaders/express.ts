// src/loaders/express.ts
//
// Express middleware setup — extracted from app.ts for clean separation.
// This loader handles CORS, body parsing, cookies, security headers.

import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import morgan from "morgan";
import { randomUUID } from "crypto";
import { env } from "../config/env.js";
import { requestTimeout } from "../middleware/timeout.js";
import { csrfMiddleware } from "../middleware/csrf.js";

const normalizeOrigin = (value: string): string => value.trim().replace(/\/+$/, "");

export function setupExpress(app: Express): void {
  app.set("trust proxy", 1);

  // ── Request correlation IDs ────────────────────────────────────────────────
  // Attach X-Request-ID to every request so logs can be correlated across services.
  app.use((req: Request, res: Response, next: NextFunction) => {
    const id = (req.headers["x-request-id"] as string | undefined) ?? randomUUID();
    req.headers["x-request-id"] = id;
    res.setHeader("X-Request-ID", id);
    next();
  });

  // ── Security headers ───────────────────────────────────────────────────────
  // Strict CSP for the API. Swagger UI (/api-docs) gets a relaxed policy via its
  // own middleware (swagger-ui-express sets its own headers), so we disable COEP
  // to not break it. All other paths get a deny-everything CSP — this is a JSON
  // API, not an HTML app.
  app.use(
    helmet({
      crossOriginEmbedderPolicy: false,
      contentSecurityPolicy: {
        directives: {
          defaultSrc:     ["'none'"],
          scriptSrc:      ["'self'", "'unsafe-inline'"],  // needed by swagger-ui
          styleSrc:       ["'self'", "'unsafe-inline'"],  // needed by swagger-ui
          imgSrc:         ["'self'", "data:", "validator.swagger.io"],
          connectSrc:     ["'self'"],
          fontSrc:        ["'self'", "data:"],
          objectSrc:      ["'none'"],
          frameAncestors: ["'none'"],
          formAction:     ["'self'"],
          baseUri:        ["'self'"],
        },
      },
      // Prevent clickjacking on the API
      frameguard:     { action: "deny" },
      // Don't leak referrer info
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      // Force HTTPS in production
      hsts:           env.isProd
        ? { maxAge: 31_536_000, includeSubDomains: true, preload: true }
        : false,
    }),
  );

  // ── CORS ───────────────────────────────────────────────────────────────────
  const allowedOrigins = [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://localhost:3002",
    "http://localhost:5173",
    ...env.cors.origins,
  ];

  // Specific Vercel preview-URL patterns for THIS project only.
  // The old wildcard `*.vercel.app` allowed ANY Vercel deployment to make
  // credentialed requests — replaced with an allowlist + pattern per app.
  const VERCEL_PREVIEW_PATTERN = /^https:\/\/orderslice(-[a-z0-9]+)?(-[a-z0-9]+)?\.vercel\.app$/;

  const isOriginAllowed = (origin?: string): boolean => {
    if (!origin) return true;
    const normalized = normalizeOrigin(origin);
    return (
      allowedOrigins.includes(normalized) ||
      VERCEL_PREVIEW_PATTERN.test(normalized) ||
      // JazzCash and EasyPaisa hosted-checkout pages form-POST to our return URLs
      // with their own domain as the Origin header. Allow them so the payment
      // return handler can redirect the customer to the frontend.
      normalized.endsWith(".jazzcash.com.pk") ||
      normalized.endsWith(".easypaisa.com.pk")
    );
  };

  const allowedMethods = ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"];
  const allowedHeaders  = ["Content-Type", "Authorization", "x-shop-id", "x-csrf-token", "x-request-id"];
  const exposedHeaders  = ["X-CSRF-Token"];

  // Explicit OPTIONS handler
  app.use((req, res, next) => {
    if (req.method !== "OPTIONS") return next();

    const requestOrigin = req.headers.origin;
    if (!isOriginAllowed(requestOrigin)) {
      return res.status(403).json({
        success: false,
        status:  "fail",
        message: `CORS blocked for origin: ${requestOrigin ?? "unknown"}`,
      });
    }

    if (requestOrigin) {
      res.header("Access-Control-Allow-Origin", requestOrigin);
      res.header("Vary", "Origin");
    }
    res.header("Access-Control-Allow-Credentials", "true");
    res.header("Access-Control-Allow-Methods", allowedMethods.join(","));
    res.header("Access-Control-Allow-Headers", allowedHeaders.join(","));
    res.header("Access-Control-Expose-Headers", exposedHeaders.join(","));
    return res.sendStatus(204);
  });

  app.use(cors({
    origin(origin, callback) {
      if (isOriginAllowed(origin)) return callback(null, true);
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials:         true,
    methods:             allowedMethods,
    allowedHeaders,
    exposedHeaders,
    optionsSuccessStatus: 204,
  }));

  // ── Raw body capture for webhook verification ─────────────────────────────
  app.use(
    express.json({
      limit: "10mb",
      verify: (req: any, _res, buf) => {
        if (req.path.startsWith("/api/v1/webhooks")) {
          req.rawBody = buf.toString();
        }
      },
    }),
  );
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // ── CSRF protection ────────────────────────────────────────────────────────
  // Must run AFTER cookie-parser so req.cookies is populated.
  app.use(csrfMiddleware);

  // ── Cache-Control headers ──────────────────────────────────────────────────
  // Public read-heavy endpoints get a short public cache so CDN/browser
  // can serve them without hitting the database on every request.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== "GET") return next();

    const p = req.path;

    // Public menu/shop browsing — safe to cache for 30 s (stale-while-revalidate
    // lets the CDN serve stale content while it refreshes in the background)
    if (
      p.startsWith("/api/v1/customer/shops") ||
      p.startsWith("/api/v1/customer/menu/") ||
      p.startsWith("/api/v1/reviews/") ||
      p.startsWith("/api/v1/admin/plans/tiers")
    ) {
      res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
      return next();
    }

    // Everything else: no client-side caching (orders, auth, personal data)
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  // ── Request logging ────────────────────────────────────────────────────────
  app.use(morgan(env.isDev ? "dev" : "combined"));

  // ── Global timeout ─────────────────────────────────────────────────────────
  app.use(requestTimeout(30_000));
}
