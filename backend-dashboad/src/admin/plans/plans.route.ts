// src/admin/plans/plans.route.ts
//
// REST routes for admin plan management.

import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  getTierDefaults,
  listShopsWithPlans,
  getShopPlan,
  assignPlan,
  updateLimits,
  grantGrace,
  createSubscription,
  cancelSubscription,
  listSubscriptions,
  getShopSubscription,
} from "./plans.controller.js";

const router = Router();

// ── Plan tier definitions ───────────────────────────────────────────────────
router.get("/plans/tiers",             asyncHandler(getTierDefaults));
router.get("/plans",                   asyncHandler(listShopsWithPlans));
router.get("/plans/:shopId",           asyncHandler(getShopPlan));
router.put("/plans/:shopId",           asyncHandler(assignPlan));
router.patch("/plans/:shopId/limits",  asyncHandler(updateLimits));
router.post("/plans/:shopId/grace",    asyncHandler(grantGrace));

// ── Subscriptions ───────────────────────────────────────────────────────────
router.get("/subscriptions",                asyncHandler(listSubscriptions));
router.get("/subscriptions/:shopId",        asyncHandler(getShopSubscription));
router.post("/subscriptions/:shopId",       asyncHandler(createSubscription));
router.delete("/subscriptions/:shopId",     asyncHandler(cancelSubscription));

export default router;
