// src/config/env.ts
//
// Single source of truth for ALL environment variables.
//
// Every variable used anywhere in the codebase is declared, validated,
// and typed here.  If a required variable is missing the server refuses
// to boot — fail-fast, not fail-at-3-AM-in-production.
//
// Usage:  import { env } from "../config/env.js";
//         env.supabase.url   // string (guaranteed present)

import "dotenv/config";
import { z } from "zod";

// ── Schema ─────────────────────────────────────────────────────────────────────

const envSchema = z.object({
  // ── Core ──────────────────────────────────────────────────────────────────
  PORT:     z.coerce.number().default(4000),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

  // ── Database ──────────────────────────────────────────────────────────────
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DIRECT_URL:   z.string().optional(),

  // ── Supabase ──────────────────────────────────────────────────────────────
  SUPABASE_URL:              z.string().url("SUPABASE_URL must be a valid URL"),
  SUPABASE_ANON_KEY:         z.string().min(1, "SUPABASE_ANON_KEY is required"),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, "SUPABASE_SERVICE_ROLE_KEY is required"),

  // ── Media ─
  MEDIA_PUBLIC_BASE_URL: z.preprocess(
    value => typeof value === "string" ? value.trim() || undefined : value,
    z.url({ protocol: /^https?$/ }).refine(value => !/[?#]/.test(value), "Media URLs cannot contain a query or fragment").optional(),
  ),
  SHOP_MEDIA_QUOTA_MB: z.coerce.number().int().positive().default(500),

  // ── Auth ──────────────────────────────────────────────────────────────────
  JWT_SECRET: z.string().min(1).default("dev-secret-change-me"),

  // ── CORS ──────────────────────────────────────────────────────────────────
  CORS_ORIGIN: z.string().default(""),

  // ── Frontend URLs ─────────────────────────────────────────────────────────
  FRONTEND_URL:        z.string().default("http://localhost:3000"),
  OWNER_FRONTEND_URL:  z.string().optional(),
  SHOP_DASHBOARD_URL:  z.string().optional(),

  // ── SMTP (optional — email features degrade gracefully) ───────────────────
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string().optional(),

  // ── Redis (optional — rate limiter falls back to in-memory) ───────────────
  REDIS_URL:      z.string().optional(),
  REDIS_HOST:     z.string().default("localhost"),
  REDIS_PORT:     z.coerce.number().default(6379),
  REDIS_PASSWORD: z.string().optional(),

  // ── Admin defaults ────────────────────────────────────────────────────────
  ADMIN_EMAIL_NOTIFICATIONS:  z.string().optional(),
  ADMIN_AUTO_APPROVE_SHOPS:   z.string().optional(),

  // ── Payment Gateways ────────────────────────────────────────────────────
  JAZZCASH_MERCHANT_ID:      z.string().optional(),
  JAZZCASH_SECRET_KEY:       z.string().optional(),
  // Old name (keep for backward compat)
  JAZZCASH_API_URL:          z.string().optional(),
  JAZZCASH_SANDBOX_API_URL:  z.string().optional(),
  JAZZCASH_PROD_API_URL:     z.string().optional(),

  EASYPAISA_MERCHANT_ID:      z.string().optional(),
  EASYPAISA_SECRET_KEY:       z.string().optional(),
  EASYPAISA_SANDBOX_API_URL:  z.string().optional(),
  EASYPAISA_PROD_API_URL:     z.string().optional(),
  EASYPAISA_SANDBOX_CONFIRM_URL: z.string().optional(),
  EASYPAISA_PROD_CONFIRM_URL:    z.string().optional(),

  // Publicly-reachable base URL of THIS backend — the gateways POST the
  // payment result back to <PUBLIC_API_URL>/api/v1/payments/return/<provider>.
  // For sandbox testing behind localhost, expose it via a tunnel (ngrok, etc.).
  PUBLIC_API_URL: z.string().optional(),

  PAYMENT_ENCRYPTION_KEY: z.string().min(32, "PAYMENT_ENCRYPTION_KEY is required and must be ≥32 characters. Generate one with: openssl rand -base64 32"),

  // ── Payouts ─────────────────────────────────────────────────────────────
  PAYOUT_MIN_THRESHOLD:    z.coerce.number().default(1000),
  PAYOUT_SCHEDULE:         z.enum(["daily", "weekly", "biweekly", "monthly"]).default("weekly"),

  // ── Firebase ──────────────────────────────────────────────────────────────
  FIREBASE_PROJECT_ID:        z.string().optional(),
  FIREBASE_CLIENT_EMAIL:      z.string().optional(),
  FIREBASE_PRIVATE_KEY:       z.string().optional(),
  FIREBASE_VAPID_KEY:         z.string().optional(),

  // ── Monitoring ────────────────────────────────────────────────────────────────
  SENTRY_DSN: z.string().url().optional(),
});

// ── Validate ───────────────────────────────────────────────────────────────────

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Environment validation failed:");
  console.error("");
  for (const issue of parsed.error.issues) {
    const path = issue.path.join(".");
    console.error(`  • ${path}: ${issue.message}`);
  }
  console.error("");
  console.error("Please check your .env file and ensure all required variables are set.");
  console.error("See .env.example for documentation.");
  process.exit(1);
}

const v = parsed.data;

// Production-only hard requirements that can't be encoded in Zod defaults alone.
if (v.NODE_ENV === "production" && v.JWT_SECRET === "dev-secret-change-me") {
  console.error("❌ JWT_SECRET must be set to a strong secret in production.");
  process.exit(1);
}

// ── Typed config object ────────────────────────────────────────────────────────

export const env = {
  port:    v.PORT,
  nodeEnv: v.NODE_ENV,
  isDev:   v.NODE_ENV === "development",
  isProd:  v.NODE_ENV === "production",
  isTest:  v.NODE_ENV === "test",

  database: {
    url:       v.DATABASE_URL,
    directUrl: v.DIRECT_URL,
  },

  supabase: {
    url:            v.SUPABASE_URL,
    anonKey:        v.SUPABASE_ANON_KEY,
    serviceRoleKey: v.SUPABASE_SERVICE_ROLE_KEY,
  },

  media: {
    publicBaseUrl: v.MEDIA_PUBLIC_BASE_URL,
    shopQuotaBytes: v.SHOP_MEDIA_QUOTA_MB * 1024 * 1024,
  },

  auth: {
    jwtSecret: v.JWT_SECRET,
  },

  cors: {
    origins: v.CORS_ORIGIN
      .split(",")
      .map((o) => o.trim().replace(/\/+$/, ""))
      .filter(Boolean),
  },

  frontend: {
    url:           v.FRONTEND_URL,
    ownerUrl:      v.OWNER_FRONTEND_URL,
    dashboardUrl:  v.SHOP_DASHBOARD_URL,
    /** Resolve the shop dashboard URL for invitation links */
    resolveBaseUrl(): string {
      return v.SHOP_DASHBOARD_URL ?? v.FRONTEND_URL;
    },
  },

  smtp: {
    host: v.SMTP_HOST,
    port: v.SMTP_PORT,
    user: v.SMTP_USER,
    pass: v.SMTP_PASS,
    from: v.MAIL_FROM ?? v.SMTP_USER ?? "no-reply@example.com",
    isConfigured: !!(v.SMTP_HOST && v.SMTP_PORT && v.SMTP_USER && v.SMTP_PASS),
  },

  redis: {
    url:      v.REDIS_URL,
    host:     v.REDIS_HOST,
    port:     v.REDIS_PORT,
    password: v.REDIS_PASSWORD,
    isConfigured: !!(v.REDIS_URL || v.REDIS_HOST !== "localhost"),
  },

  admin: {
    emailNotifications: v.ADMIN_EMAIL_NOTIFICATIONS,
    autoApproveShops:   v.ADMIN_AUTO_APPROVE_SHOPS,
  },

  // Public base URL of this backend (used to build gateway return URLs).
  publicApiUrl: v.PUBLIC_API_URL || `http://localhost:${v.PORT}`,

  payment: {
    encryptionKey: v.PAYMENT_ENCRYPTION_KEY,
    jazzcash: {
      merchantId:     v.JAZZCASH_MERCHANT_ID,
      secretKey:      v.JAZZCASH_SECRET_KEY,
      // Hosted "Page Redirection" checkout — the browser form-POSTs here.
      sandboxApiUrl:  v.JAZZCASH_SANDBOX_API_URL || v.JAZZCASH_API_URL || "https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform",
      prodApiUrl:     v.JAZZCASH_PROD_API_URL || "https://payments.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform",
      isConfigured:   !!(v.JAZZCASH_MERCHANT_ID && v.JAZZCASH_SECRET_KEY),
    },
    easypaisa: {
      merchantId:     v.EASYPAISA_MERCHANT_ID,
      secretKey:      v.EASYPAISA_SECRET_KEY,
      // Easypay hosted checkout — the browser form-POSTs to Index.jsf.
      sandboxApiUrl:  v.EASYPAISA_SANDBOX_API_URL ?? "https://easypaystg.easypaisa.com.pk/easypay/Index.jsf",
      prodApiUrl:     v.EASYPAISA_PROD_API_URL ?? "https://easypay.easypaisa.com.pk/easypay/Index.jsf",
      sandboxConfirmUrl: v.EASYPAISA_SANDBOX_CONFIRM_URL ?? "https://easypaystg.easypaisa.com.pk/easypay/Confirm.jsf",
      prodConfirmUrl:    v.EASYPAISA_PROD_CONFIRM_URL ?? "https://easypay.easypaisa.com.pk/easypay/Confirm.jsf",
      isConfigured:   !!(v.EASYPAISA_MERCHANT_ID && v.EASYPAISA_SECRET_KEY),
    },
    payout: {
      minThreshold: v.PAYOUT_MIN_THRESHOLD,
      schedule:     v.PAYOUT_SCHEDULE,
    },
  },

  firebase: {
    projectId:   v.FIREBASE_PROJECT_ID,
    clientEmail: v.FIREBASE_CLIENT_EMAIL,
    privateKey:  v.FIREBASE_PRIVATE_KEY,
    vapidKey:    v.FIREBASE_VAPID_KEY,
    isConfigured: !!(v.FIREBASE_PROJECT_ID && v.FIREBASE_CLIENT_EMAIL && v.FIREBASE_PRIVATE_KEY),
  },

  monitoring: {
    sentryDsn:     v.SENTRY_DSN,
    isConfigured:  !!v.SENTRY_DSN,
  },
} as const;
