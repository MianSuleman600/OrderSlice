// src/loaders/routes.ts
//
// Centralized route mounting — all routes in one place.
// Replaces the 17+ app.use() calls that were scattered in app.ts.

import type { Express } from "express";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "../config/swagger.js";
import { env } from "../config/env.js";
import { asyncHandler } from "../utils/asyncHandler.js";

import { createAuthRouter }                               from "../core/auth/auth.route.js";
import { authenticate, requireRole, requireShop }         from "../core/auth/auth.middleware.js";
import adminRouter                                        from "../admin/index.js";
import publicLeadRouter                                   from "../admin/leads/public.route.js";
import publicInviteRouter                                 from "../admin/invite/public.route.js";
import publicPlanTiersRouter                              from "../admin/plans/public.route.js";
import inventoryRouter                                    from "../features/inventory/inventory.route.js";
import recipeRouter                                       from "../features/recipe/recipe.router.js";
import categoryRouter                                     from "../features/Menu-items/Category/category.route.js";
import menuItemRouter                                     from "../features/Menu-items/items/items.route.js";
import orderRouter                                        from "../features/orders/orders.route.js";
import uploadRouter                                       from "../features/Upload/upload.routes.js";
import bannerRouter                                       from "../features/banners/banners.route.js";
import dealRouter                                         from "../features/deals/deals.route.js";
import commentsRouter                                     from "../features/comments/comments.route.js";
import notificationsRouter                                from "../features/notifications/notifications.route.js";
import shopRouter                                         from "../features/shop/shop.route.js";
import reportsRouter                                      from "../features/reports/reports.route.js";
import transactionsRouter                                 from "../features/transactions/transactions.route.js";
import { ownerRouter as paymentOwnerRouter }              from "../features/payments/payment.route.js";
import customerRouter                                     from "../customer/index.js";
import publicReviewsRouter                                from "../features/reviews/reviews.public.route.js";
import supportRouter                                       from "../features/support/support.route.js";
import tablesRouter                                        from "../features/tables/tables.route.js";

// ── Payment webhook routes (raw body, no auth) ──────────────────────────────
import {
  handleJazzCashWebhook,
  handleEasyPaisaWebhook,
  handleJazzCashReturn,
  handleEasyPaisaReturn,
} from "../features/payments/webhook.service.js";

export function setupRoutes(app: Express): void {
  // ── Auth routers (public, per-role) ────────────────────────────────────────
  const adminAuthRouter    = createAuthRouter("admin");
  const ownerAuthRouter    = createAuthRouter("owner");
  const customerAuthRouter = createAuthRouter("customer");

  app.use("/api/v1/admin/auth",    adminAuthRouter);
  app.use("/api/v1/owner/auth",    ownerAuthRouter);
  app.use("/api/v1/customer/auth", customerAuthRouter);

  // Legacy paths (backward compat)
  app.use("/admin/auth",    adminAuthRouter);
  app.use("/owner/auth",    ownerAuthRouter);
  app.use("/customer/auth", customerAuthRouter);

  // ── Public routes ──────────────────────────────────────────────────────────
  app.use("/api/v1", publicLeadRouter);
  app.use("/api/v1", publicInviteRouter);
  app.use("/api/v1/reviews", publicReviewsRouter);

  // ── Payment webhooks (no auth) ─────────────────────────────────────────────
  app.post("/api/v1/webhooks/jazzcash",         asyncHandler(handleJazzCashWebhook));
  app.post("/api/v1/webhooks/easypaisa",        asyncHandler(handleEasyPaisaWebhook));
  // Legacy webhook paths (registered in some JazzCash merchant portals)
  app.post("/api/payments/jazzcash-webhook",    asyncHandler(handleJazzCashWebhook));
  app.post("/api/payments/easypaisa-webhook",   asyncHandler(handleEasyPaisaWebhook));

  // ── Gateway browser-return endpoints (no auth) ─────────────────────────────
  // JazzCash POSTs its result here; EasyPaisa redirects (GET). Both then 302 the
  // customer's browser to the customer-app result page.
  app.all("/api/v1/payments/return/jazzcash",   asyncHandler(handleJazzCashReturn));
  app.all("/api/v1/payments/return/easypaisa",  asyncHandler(handleEasyPaisaReturn));

  // ── Customer routes (must mount BEFORE owner catch-all) ────────────────────
  app.use("/api/v1/customer", customerRouter);

  // ── Admin routes ───────────────────────────────────────────────────────────
  app.use("/api/v1/admin", publicPlanTiersRouter);
  app.use("/api/v1/admin", authenticate, requireRole("admin"), adminRouter);

  // ── Owner routes (authenticated + shop context) ────────────────────────────
  const ownerAuth = [authenticate, requireRole("owner"), requireShop] as const;

  app.use("/api/v1/inventory",   ...ownerAuth, inventoryRouter);
  app.use("/api/v1",             ...ownerAuth, bannerRouter);
  app.use("/api/v1",             ...ownerAuth, dealRouter);
  app.use("/api/v1",             ...ownerAuth, commentsRouter);
  app.use("/api/v1",             ...ownerAuth, notificationsRouter);
  app.use("/api/v1",             ...ownerAuth, shopRouter);
  app.use("/api/v1",             ...ownerAuth, reportsRouter);
  app.use("/api/v1",             ...ownerAuth, transactionsRouter);
  app.use("/api/v1/recipes",     ...ownerAuth, recipeRouter);
  app.use("/api/v1",             ...ownerAuth, categoryRouter);
  app.use("/api/v1/menu-items",  ...ownerAuth, menuItemRouter);
  app.use("/api/v1/orders",      ...ownerAuth, orderRouter);
  app.use("/api/v1",             ...ownerAuth, uploadRouter);
  app.use("/api/v1/owner",       ...ownerAuth, paymentOwnerRouter);
  app.use("/api/v1",             ...ownerAuth, supportRouter);
  app.use("/api/v1",             ...ownerAuth, tablesRouter);

  // ── API Docs — dev/test only, never exposed in production ─────────────────
  if (!env.isProd) {
    app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
    app.get("/api-docs.json", (_req, res) => res.json(swaggerSpec));
  }
}
