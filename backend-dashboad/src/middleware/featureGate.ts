// src/middleware/featureGate.ts
//
// Plan-aware feature gating middleware.
// Prepares the system for subscription tiers (free, pro, enterprise).
//
// Usage in routes:
//   router.get("/reports", requirePlan(["pro", "enterprise"]), handler);
//   router.post("/items",  requireLimit("maxMenuItems", getItemCount), handler);

import type { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError.js";

// ── Plan definitions ────────────────────────────────────────────────────────

export type PlanTier = "free" | "starter" | "pro" | "enterprise";

export interface PlanLimits {
  maxMenuItems:    number;
  maxOrders:       number; // per month
  maxStaff:        number;
  maxBanners:      number;
  advancedReports: boolean;
  bulkImport:      boolean;
  apiAccess:       boolean;
  customDomain:    boolean;
}

export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  free: {
    maxMenuItems:    50,
    maxOrders:       100,
    maxStaff:        1,
    maxBanners:      2,
    advancedReports: false,
    bulkImport:      false,
    apiAccess:       false,
    customDomain:    false,
  },
  starter: {
    maxMenuItems:    200,
    maxOrders:       500,
    maxStaff:        3,
    maxBanners:      5,
    advancedReports: false,
    bulkImport:      true,
    apiAccess:       false,
    customDomain:    false,
  },
  pro: {
    maxMenuItems:    Infinity,
    maxOrders:       Infinity,
    maxStaff:        10,
    maxBanners:      20,
    advancedReports: true,
    bulkImport:      true,
    apiAccess:       true,
    customDomain:    false,
  },
  enterprise: {
    maxMenuItems:    Infinity,
    maxOrders:       Infinity,
    maxStaff:        Infinity,
    maxBanners:      Infinity,
    advancedReports: true,
    bulkImport:      true,
    apiAccess:       true,
    customDomain:    true,
  },
};

// ── Middleware factories ────────────────────────────────────────────────────

/**
 * Blocks requests unless the shop's plan is one of the allowed tiers.
 *
 * TODO: when subscription model is implemented, read the shop's plan from
 *       the DB (req.shopPlan). For now, defaults to "pro" to unblock all features.
 */
export function requirePlan(allowedPlans: PlanTier[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    // TODO: read from shop subscription once implemented
    const shopPlan: PlanTier = (req as any).shopPlan ?? "pro";

    if (!allowedPlans.includes(shopPlan)) {
      throw new AppError(
        `This feature requires a ${allowedPlans.join(" or ")} plan. Current plan: ${shopPlan}`,
        403,
      );
    }

    next();
  };
}

/**
 * Checks a numeric usage limit against the shop's plan.
 *
 * @param limitKey   Which limit to check (e.g. "maxMenuItems")
 * @param getUsage   Async function that returns the current count
 */
export function requireLimit(
  limitKey: keyof PlanLimits,
  getUsage:  (req: Request) => Promise<number>,
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const shopPlan: PlanTier = (req as any).shopPlan ?? "pro";
    const limits = PLAN_LIMITS[shopPlan];
    const limit  = limits[limitKey];

    if (typeof limit !== "number") return next();
    if (!Number.isFinite(limit))   return next();

    const usage = await getUsage(req);

    if (usage >= limit) {
      throw new AppError(
        `Plan limit reached: ${limitKey} (${usage}/${limit}). Please upgrade your plan.`,
        403,
      );
    }

    next();
  };
}

/**
 * Checks a boolean feature flag against the shop's plan.
 */
export function requireFeature(featureKey: keyof PlanLimits) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const shopPlan: PlanTier = (req as any).shopPlan ?? "pro";
    const limits = PLAN_LIMITS[shopPlan];
    const enabled = limits[featureKey];

    if (enabled !== true) {
      throw new AppError(
        `"${featureKey}" requires a plan upgrade. Current plan: ${shopPlan}`,
        403,
      );
    }

    next();
  };
}
