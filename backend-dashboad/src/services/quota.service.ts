// src/services/quota.service.ts
//
// Core quota enforcement engine.
// - Single responsibility: reads plan + counts resources → allows or blocks
// - Fail-open on DB errors — never block creation due to infrastructure failure
// - Grace-period aware — deferred enforcement after downgrade
// - Request-scoped: plan loaded once per call via the passed transaction client

import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/AppError.js";
import { logger } from "../lib/logger.js";
import {
  PLAN_DEFAULTS,
  RESOURCE_CONFIG,
  type ResourceKey,
  type QuotaLimits,
} from "../config/plan-defaults.js";

type TxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

interface EffectivePlan extends QuotaLimits {
  tier: string;
  warningThresholdPct: number;
  gracePeriodUntil: Date | null;
}

export interface UsageEntry {
  used: number;
  limit: number;
}

export interface UsageSummary {
  plan: { tier: string; isOnTrial: boolean; gracePeriodUntil: string | null } | null;
  usage: Record<string, UsageEntry>;
}

// ─── Helper: start of today (UTC) ────────────────────────────────────────────
const startOfToday = (): Date => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
};

// ─── QuotaService ────────────────────────────────────────────────────────────

export class QuotaService {
  /**
   * Load the effective plan for a shop.
   * Returns Basic defaults if no plan record exists (fail-open).
   */
  static async getEffectivePlan(
    shopId: string,
    tx?: TxClient,
  ): Promise<EffectivePlan> {
    const client = tx ?? prisma;
    const plan = await (client as any).shopPlan.findUnique({
      where: { shopId },
    });

    if (!plan) {
      logger.warn({ shopId }, "No plan found for shop — applying Basic defaults");
      const defaults = PLAN_DEFAULTS.basic!;
      return {
        maxBanners: defaults.maxBanners,
        maxMenuItems: defaults.maxMenuItems,
        maxCategories: defaults.maxCategories,
        maxInventoryItems: defaults.maxInventoryItems,
        maxOrdersPerDay: defaults.maxOrdersPerDay,
        maxTeamMembers: defaults.maxTeamMembers,
        tier: "basic",
        warningThresholdPct: 80,
        gracePeriodUntil: null,
      };
    }

    // Grace period logging
    if (plan.gracePeriodUntil && plan.gracePeriodUntil > new Date()) {
      logger.info(
        { shopId, gracePeriodUntil: plan.gracePeriodUntil },
        "Shop in grace period — enforcing current tier limits",
      );
    }

    return {
      tier: plan.tier,
      maxBanners: plan.maxBanners,
      maxMenuItems: plan.maxMenuItems,
      maxCategories: plan.maxCategories,
      maxInventoryItems: plan.maxInventoryItems,
      maxOrdersPerDay: plan.maxOrdersPerDay,
      maxTeamMembers: plan.maxTeamMembers,
      warningThresholdPct: plan.warningThresholdPct,
      gracePeriodUntil: plan.gracePeriodUntil,
    };
  }

  /**
   * Assert that a resource creation is within the shop's plan quota.
   * Must be called INSIDE a transaction with the current count from the same TX.
   *
   * @param shopId     - Target shop
   * @param resource   - Resource key (banners, menuItems, etc.)
   * @param currentCount - Current count from same transaction (prevents race conditions)
   * @param tx         - Optional transaction client
   */
  static async assertWithinQuota(
    shopId: string,
    resource: ResourceKey,
    currentCount: number,
    tx?: TxClient,
  ): Promise<void> {
    let plan: EffectivePlan;
    try {
      plan = await QuotaService.getEffectivePlan(shopId, tx);
    } catch (err) {
      // Fail-open: DB error on quota check should never block creation
      logger.error(
        { err, shopId, resource },
        "Quota check DB error — failing open",
      );
      return;
    }

    const config = RESOURCE_CONFIG[resource];
    const limit: number = plan[config.planField];

    // -1 = unlimited — skip check
    if (limit === -1) return;

    if (currentCount >= limit) {
      throw new AppError(
        `You have reached your ${config.label} limit (${limit}) on the ${plan.tier} plan. Upgrade your plan for more.`,
        403,
        "QUOTA_EXCEEDED",
      );
    }
  }

  /**
   * Full usage summary for a shop — used by admin dashboard and shop quota endpoint.
   */
  static async getUsageSummary(shopId: string): Promise<UsageSummary> {
    const [plan, banners, menuItems, categories, inventory, teamMembers, todayOrders] =
      await Promise.all([
        prisma.shopPlan.findUnique({ where: { shopId } }),
        prisma.banner.count({ where: { shopId } }),
        prisma.menuItem.count({ where: { shopId } }),
        prisma.category.count({ where: { shopId } }),
        prisma.inventoryItem.count({ where: { shopId } }),
        prisma.invite.count({
          where: { shopId, used: true },
        }),
        prisma.order.count({
          where: { shopId, createdAt: { gte: startOfToday() } },
        }),
      ]);

    const defaults = PLAN_DEFAULTS.basic!;

    return {
      plan: plan
        ? {
            tier: plan.tier,
            isOnTrial: plan.isOnTrial,
            gracePeriodUntil: plan.gracePeriodUntil?.toISOString() ?? null,
          }
        : null,
      usage: {
        banners:        { used: banners,      limit: plan?.maxBanners        ?? defaults.maxBanners        },
        menuItems:      { used: menuItems,    limit: plan?.maxMenuItems      ?? defaults.maxMenuItems      },
        categories:     { used: categories,   limit: plan?.maxCategories     ?? defaults.maxCategories     },
        inventoryItems: { used: inventory,    limit: plan?.maxInventoryItems ?? defaults.maxInventoryItems },
        ordersToday:    { used: todayOrders,  limit: plan?.maxOrdersPerDay   ?? defaults.maxOrdersPerDay   },
        teamMembers:    { used: teamMembers,  limit: plan?.maxTeamMembers    ?? defaults.maxTeamMembers    },
      },
    };
  }
}
