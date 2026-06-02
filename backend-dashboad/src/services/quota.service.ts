import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/AppError.js";
import { logger } from "../lib/logger.js";
import {
  RESOURCE_CONFIG,
  type ResourceKey,
  type QuotaLimits,
  type PlanFeatures,
} from "../config/plan-defaults.js";
import { PlanService } from "./plan.service.js";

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

export class QuotaService {
  static async getEffectivePlan(
    shopId: string,
    tx?: TxClient,
  ): Promise<EffectivePlan> {
    const client = tx ?? prisma;
    const sub = await (client as any).subscription.findUnique({
      where: { shopId },
    });

    // Fallback defaults when no subscription exists
    const fallback: EffectivePlan = {
      maxBanners: 0,
      maxMenuItems: 0,
      maxCategories: 0,
      maxInventoryItems: 0,
      maxOrdersPerDay: 0,
      maxTeamMembers: 0,
      pushNotifications: false,
      onlinePayments: true,
      advancedReports: false,
      loyaltyProgram: false,
      tier: "monthly",
      monthlyOrderLimit: 50,
      warningThresholdPct: 80,
    };

    if (!sub) {
      logger.warn({ shopId }, "No subscription found — applying Monthly defaults");
      return fallback;
    }

    const planDef = await PlanService.getById(sub.planId);
    if (!planDef) {
      logger.warn({ shopId, planId: sub.planId }, "Plan not found in DB — applying fallback");
      return fallback;
    }

    return {
      tier: planDef.id,
      monthlyOrderLimit: planDef.monthlyOrderLimit,
      maxBanners:        sub.maxBanners        ?? planDef.maxBanners,
      maxMenuItems:      sub.maxMenuItems      ?? planDef.maxMenuItems,
      maxCategories:     sub.maxCategories     ?? planDef.maxCategories,
      maxInventoryItems: sub.maxInventoryItems ?? planDef.maxInventoryItems,
      maxOrdersPerDay:   sub.maxOrdersPerDay   ?? planDef.maxOrdersPerDay,
      maxTeamMembers:    sub.maxTeamMembers    ?? planDef.maxTeamMembers,
      pushNotifications: sub.featurePushNotifications ?? planDef.pushNotifications,
      onlinePayments:    sub.featureOnlinePayments    ?? planDef.onlinePayments,
      advancedReports:   sub.featureAdvancedReports   ?? planDef.advancedReports,
      loyaltyProgram:    sub.featureLoyaltyProgram    ?? planDef.loyaltyProgram,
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

    const tier = sub?.planId ?? "monthly";
    const planDef = await PlanService.getById(tier);

    const limits: QuotaLimits = planDef
      ? {
          maxBanners: planDef.maxBanners,
          maxMenuItems: planDef.maxMenuItems,
          maxCategories: planDef.maxCategories,
          maxInventoryItems: planDef.maxInventoryItems,
          maxOrdersPerDay: planDef.maxOrdersPerDay,
          maxTeamMembers: planDef.maxTeamMembers,
        }
      : { maxBanners: 0, maxMenuItems: 0, maxCategories: 0, maxInventoryItems: 0, maxOrdersPerDay: 0, maxTeamMembers: 0 };

    const features: PlanFeatures = planDef
      ? {
          pushNotifications: planDef.pushNotifications,
          onlinePayments: planDef.onlinePayments,
          advancedReports: planDef.advancedReports,
          loyaltyProgram: planDef.loyaltyProgram,
        }
      : { pushNotifications: false, onlinePayments: true, advancedReports: false, loyaltyProgram: false };

    return {
      plan: sub
        ? { tier: sub.planId, status: sub.status, orderCount: sub.orderCount }
        : null,
      usage: {
        banners:        { used: banners,      limit: limits.maxBanners        },
        menuItems:      { used: menuItems,    limit: limits.maxMenuItems      },
        categories:     { used: categories,   limit: limits.maxCategories     },
        inventoryItems: { used: inventory,    limit: limits.maxInventoryItems },
        ordersToday:    { used: todayOrders,  limit: limits.maxOrdersPerDay   },
        teamMembers:    { used: teamMembers,  limit: limits.maxTeamMembers    },
      },
      features,
    };
  }
}
