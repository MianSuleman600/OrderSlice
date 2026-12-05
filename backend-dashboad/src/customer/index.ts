// src/customer/index.ts
// Customer-facing API router — combines public and authenticated routes.

import { Router } from "express";
import { authenticate, requireRole } from "../core/auth/auth.middleware.js";
import { requireVerifiedCustomer } from "../core/auth/auth.middleware.js";

import customerShopRouter from "./shops/shops.route.js";
import customerCartRouter from "./cart/cart.route.js";
import customerOrderRouter from "./orders/orders.route.js";
import customerPaymentRouter from "./payments/payment.route.js";
import customerAddressRouter from "./addresses/addresses.route.js";
import customerUsersRouter from "./users/users.route.js";
import customerSavedRouter from "./saved/saved.route.js";
import customerNotificationsRouter from "./notifications/notifications.route.js";
import customerLoyaltyRouter from "../features/loyalty/loyalty.route.js";
import customerReviewsRouter from "../features/reviews/reviews.route.js";
import customerCommentsRouter from "./comments/comments.route.js";

import { customerMediaReports } from "../features/Upload/mediaReports.route.js";

const router = Router();

// ── PUBLIC routes (no auth) ────────────────────────────────────────────────
router.use(customerShopRouter);

// ── AUTHENTICATED routes (customer role + verified email) ──────────────────
const authMiddleware = [authenticate, requireRole("customer"), requireVerifiedCustomer];

router.use("/media-reports", ...authMiddleware, customerMediaReports);
router.use("/cart", ...authMiddleware, customerCartRouter);
router.use("/orders", ...authMiddleware, customerOrderRouter);
router.use("/payments", ...authMiddleware, customerPaymentRouter);
router.use("/addresses", ...authMiddleware, customerAddressRouter);
router.use("/users", ...authMiddleware, customerUsersRouter);
router.use("/saved", ...authMiddleware, customerSavedRouter);
router.use("/notifications", ...authMiddleware, customerNotificationsRouter);
router.use("/loyalty", ...authMiddleware, customerLoyaltyRouter);
router.use("/reviews", ...authMiddleware, customerReviewsRouter);
router.use("/orders", ...authMiddleware, customerCommentsRouter);

// ── Catch-all 404 for unmatched customer routes (prevents fall-through to owner routes) ─
router.use((_req, res) => {
  res.status(404).json({ error: "Route not found" });
});

export default router;
