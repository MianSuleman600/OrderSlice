// src/loaders/express.ts
//
// Express middleware setup — extracted from app.ts for clean separation.
// This loader handles CORS, body parsing, cookies, security headers.

import express, { type Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "../config/env.js";
import { requestTimeout } from "../middleware/timeout.js";

const normalizeOrigin = (value: string): string => value.trim().replace(/\/+$/, "");

export function setupExpress(app: Express): void {
  app.set("trust proxy", 1);

  // ── Security headers ───────────────────────────────────────────────────────
  app.use(
    helmet({
      crossOriginEmbedderPolicy: false,
      contentSecurityPolicy:     false,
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

  const isOriginAllowed = (origin?: string): boolean => {
    if (!origin) return true;
    const normalized = normalizeOrigin(origin);
    return (
      allowedOrigins.includes(normalized) ||
      normalized.endsWith(".vercel.app") ||
      // JazzCash and EasyPaisa hosted-checkout pages form-POST to our return URLs
      // with their own domain as the Origin header. Allow them so the payment
      // return handler can redirect the customer to the frontend.
      normalized.endsWith(".jazzcash.com.pk") ||
      normalized.endsWith(".easypaisa.com.pk")
    );
  };

  const allowedMethods = ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"];
  const allowedHeaders = ["Content-Type", "Authorization", "x-shop-id"];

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

  // ── Request logging ────────────────────────────────────────────────────────
  app.use(morgan(env.isDev ? "dev" : "combined"));

  // ── Global timeout ─────────────────────────────────────────────────────────
  app.use(requestTimeout(30_000));
}
