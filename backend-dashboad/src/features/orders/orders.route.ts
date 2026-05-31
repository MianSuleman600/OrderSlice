// src/features/orders/orders.route.ts
import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { rateLimiter }   from "../../middleware/rateLimiter.js";
import {
  createOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
} from "./orders.controller.js";

const router = Router();

/**
 * All orders routes require:
 *   1. A valid JWT (authenticate sets req.user)
 *   2. A valid shop bound to the authenticated owner (requireShop sets req.shopId)
 *
 * This guarantees every handler receives a verified, tenant-scoped shopId —
 * no controller ever trusts a shopId from the request body.
 */
router.post(
  "/",
  /**
   * 30 order creations per minute per shop.
   * Prevents burst order spam and accidental double-submit loops on the
   * operator dashboard. (Customer-facing ordering should use its own router
   * with a separate limit keyed by customerId / IP.)
   */
  rateLimiter({ windowMs: 60_000, max: 30, keyBy: "shopId", message: "Too many orders created" }),
  asyncHandler(createOrder),
);

router.get("/", asyncHandler(getOrders));

router.get("/:orderId", asyncHandler(getOrderById));

router.patch(
  "/:orderId",
  /**
   * 20 status transitions per 10 seconds per shop.
   * Prevents concurrent double-click race conditions from firing duplicate
   * transitions — the pessimistic DB lock in the service is the hard guard,
   * but rate limiting is the cheap early gate.
   */
  rateLimiter({ windowMs: 10_000, max: 20, keyBy: "shopId", message: "Too many status updates" }),
  asyncHandler(updateOrderStatus),
);

export default router;