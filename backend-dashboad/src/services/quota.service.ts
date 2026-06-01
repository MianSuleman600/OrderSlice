import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/AppError.js";
import { logger } from "../lib/logger.js";
import {
  PLAN_DEFAULTS,
  PLAN_FEATURES,
  PLAN_PRICING,
  RESOURCE_CONFIG,
  type ResourceKey,
  type QuotaLimits,
  type PlanFeatures,
} from "../config/plan-defaults.js";

type TxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

interface EffectivePlan extends QuotaLimits, PlanFeatures {
  tier: string;
  monthlyOrderLimit: number;
  warningThresholdPct: number;
}

export interface UsageEntry {
  used: number;
  limit: number;
}

export interface UsageSummary {
  plan: { tier: string; status: string; orderCount: number } | null;
  usage: Record<string, UsageEntry>;
  features: PlanFeatures;
}

const defaults = PLAN_DEFAULTS.monthly!;

export class QuotaService {
  static async getEffectivePlan(
    shopId: string,
    tx?: TxClient,
  ): Promise<EffectivePlan> {
    const client = tx ?? prisma;
    const sub = await (client as any).subscription.findUnique({
      where: { shopId },
    });

    if (!sub) {
      logger.warn({ shopId }, "No subscription found — applying Monthly defaults");
      return {
        ...defaults,
        ...PLAN_FEATURES.monthly!,
        tier: "monthly",
        monthlyOrderLimit: PLAN_PRICING["monthly"]?.monthlyOrderLimit ?? 500,
        warningThresholdPct: 80,
      };
    }

    const planDefaults = PLAN_DEFAULTS[sub.planTier] ?? defaults;
    const planFeatures = PLAN_FEATURES[sub.planTier] ?? PLAN_FEATURES.monthly!;
    const planPricing = PLAN_PRICING[sub.planTier] ?? PLAN_PRICING.monthly!;

    return {
      tier: sub.planTier,
      monthlyOrderLimit: planPricing.monthlyOrderLimit,
      maxBanners:        sub.maxBanners        ?? planDefaults.maxBanners,
      maxMenuItems:      sub.maxMenuItems      ?? planDefaults.maxMenuItems,
      maxCategories:     sub.maxCategories     ?? planDefaults.maxCategories,
      maxInventoryItems: sub.maxInventoryItems ?? planDefaults.maxInventoryItems,
      maxOrdersPerDay:   sub.maxOrdersPerDay   ?? planDefaults.maxOrdersPerDay,
      maxTeamMembers:    sub.maxTeamMembers    ?? planDefaults.maxTeamMembers,
      pushNotifications: sub.featurePushNotifications ?? planFeatures.pushNotifications,
      onlinePayments:    sub.featureOnlinePayments    ?? planFeatures.onlinePayments,
      advancedReports:   sub.featureAdvancedReports   ?? planFeatures.advancedReports,
      loyaltyProgram:    sub.featureLoyaltyProgram    ?? planFeatures.loyaltyProgram,
      warningThresholdPct: 80,
    };
  }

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
      logger.error({ err, shopId, resource }, "Quota check DB error — failing open");
      return;
    }

    const config = RESOURCE_CONFIG[resource];
    const limit: number = plan[config.planField];

    if (limit === -1) return;

    if (currentCount >= limit) {
      throw new AppError(
        `You have reached your ${config.label} limit (${limit}) on the ${plan.tier} plan. Upgrade your plan for more.`,
        403,
        "QUOTA_EXCEEDED",
      );
    }
  }

  static async assertFeatureEnabled(
    shopId: string,
    feature: keyof PlanFeatures,
  ): Promise<void> {
    const plan = await QuotaService.getEffectivePlan(shopId);
    const enabled = plan[feature];

    if (!enabled) {
      const label = feature.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
      throw new AppError(
        `${label} is not available on the ${plan.tier} plan. Please upgrade.`,
        403,
        "FEATURE_NOT_AVAILABLE",
      );
    }
  }

  static async getUsageSummary(shopId: string): Promise<UsageSummary> {
    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);

    const [sub, banners, menuItems, categories, inventory, teamMembers, todayOrders] =
      await Promise.all([
        prisma.subscription.findUnique({ where: { shopId } }),
        prisma.banner.count({ where: { shopId } }),
        prisma.menuItem.count({ where: { shopId } }),
        prisma.category.count({ where: { shopId } }),
        prisma.inventoryItem.count({ where: { shopId } }),
        prisma.invite.count({ where: { shopId, used: true } }),
        prisma.order.count({ where: { shopId, createdAt: { gte: startOfToday } } }),
      ]);

    const tier = sub?.planTier ?? "monthly";
    const limits = PLAN_DEFAULTS[tier] ?? defaults;
    const features = PLAN_FEATURES[tier] ?? PLAN_FEATURES.monthly!;

    return {
      plan: sub
        ? { tier: sub.planTier, status: sub.status, orderCount: sub.orderCount }
        : null,
      usage: {
        banners:        { used: banners,      limit: limits.maxBanners        },
        menuItems:      { used: menuItems,    limit: limits.maxMenuItems      },
        categories:     { used: categories,   limit: limits.maxCategories     },
        inventoryItems: { used: inventory,    limit: limits.maxInventoryItems },
        ordersToday:    { used: todayOrders,  limit: limits.maxOrdersPerDay   },
        teamMembers:    { used: teamMembers,  limit: limits.maxTeamMembers    },
      },
      features: {
        pushNotifications: features.pushNotifications,
        onlinePayments:    features.onlinePayments,
        advancedReports:   features.advancedReports,
        loyaltyProgram:    features.loyaltyProgram,
      },
    };
  }
}
