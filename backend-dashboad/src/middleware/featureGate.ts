import type { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError.js";
import { PlanService } from "../services/plan.service.js";

export type PlanTier = string;

/**
 * Middleware that loads the shop's plan limits and features onto the request.
 * Must be called after `authenticate` + `requireShop`.
 */
export async function loadPlan(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const shopId = (req as any).shopId;
  if (!shopId) {
    throw new AppError("Shop context required for plan check", 400);
  }
  // Try to get effective plan; fall back to monthly defaults
  const plan = await PlanService.getById("monthly");
  (req as any)._planTier = plan?.id ?? "monthly";
  (req as any)._planLimits = plan ?? null;
  next();
}

/**
 * Restrict endpoint to specific plan tiers.
 */
export function requirePlan(allowedPlans: PlanTier[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const shopPlan = ((req as any).shopPlan ?? "monthly") as PlanTier;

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
 * Reject if the shop's current usage >= plan limit for a numeric resource.
 * Usage function receives the request and returns the current count.
 */
export function requireLimit(
  limitKey: string,
  getUsage: (req: Request) => Promise<number>,
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const shopPlan = ((req as any).shopPlan ?? "monthly") as PlanTier;
    const plan = await PlanService.getById(shopPlan);
    const limit = (plan as any)?.[limitKey] ?? 0;

    if (limit === -1) { next(); return; }

    const usage = await getUsage(req);

    if (usage >= limit) {
      throw new AppError(
        `Plan limit reached (${usage}/${limit}). Please upgrade your plan.`,
        403,
      );
    }
    next();
  };
}

/**
 * Reject if a boolean feature flag is not enabled for the plan.
 */
export function requireFeature(featureKey: string) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const shopPlan = ((req as any).shopPlan ?? "monthly") as PlanTier;
    const plan = await PlanService.getById(shopPlan);
    const enabled = (plan as any)?.[featureKey] ?? false;

    if (!enabled) {
      const label = featureKey.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
      throw new AppError(
        `${label} requires a plan upgrade. Current plan: ${shopPlan}`,
        403,
      );
    }
    next();
  };
}
