// src/admin/plans/plans.service.ts
//
// Business logic for plan management — assignment, downgrades, grace periods.

import { PlansRepository } from "./plans.repository.js";
import { AppError } from "../../utils/AppError.js";
import { QuotaService } from "../../services/quota.service.js";
import { PLAN_DEFAULTS, planRank, PLAN_PRICING, getPlanPricing } from "../../config/plan-defaults.js";
import { PaymentRepository } from "../../features/payments/payment.repository.js";
import type { AssignPlanDTO, UpdateLimitsDTO, GrantGraceDTO } from "./plans.schema.js";

class AdminPlansService {
  /** List all tier definitions with their default limits and pricing. */
  getTierDefaults() {
    return PLAN_PRICING;
  }

  /** Get a shop's current plan + live resource usage + change history. */
  async getShopPlan(shopId: string) {
    const shop = await PlansRepository.findShopById(shopId);
    if (!shop) throw new AppError("Shop not found", 404);

    const usage = await QuotaService.getUsageSummary(shopId);
    const history = await PlansRepository.findHistoryByShopId(shopId);

    return {
      shop: {
        id: shop.id,
        name: shop.profile?.shopName ?? "Unnamed shop",
      },
      plan: shop.ShopPlan
        ? {
            id: shop.ShopPlan.id,
            tier: shop.ShopPlan.tier,
            maxBanners: shop.ShopPlan.maxBanners,
            maxMenuItems: shop.ShopPlan.maxMenuItems,
            maxCategories: shop.ShopPlan.maxCategories,
            maxInventoryItems: shop.ShopPlan.maxInventoryItems,
            maxOrdersPerDay: shop.ShopPlan.maxOrdersPerDay,
            maxTeamMembers: shop.ShopPlan.maxTeamMembers,
            warningThresholdPct: shop.ShopPlan.warningThresholdPct,
            gracePeriodUntil: shop.ShopPlan.gracePeriodUntil?.toISOString() ?? null,
            isOnTrial: shop.ShopPlan.isOnTrial,
            trialEndsAt: shop.ShopPlan.trialEndsAt?.toISOString() ?? null,
            externalPlanId: shop.ShopPlan.externalPlanId,
            assignedBy: shop.ShopPlan.assignedBy,
            assignedAt: shop.ShopPlan.assignedAt.toISOString(),
            note: shop.ShopPlan.note,
          }
        : null,
      usage: usage.usage,
      history: history.map((h: any) => ({
        id: h.id,
        fromTier: h.fromTier,
        toTier: h.toTier,
        reason: h.reason,
        changedBy: h.changedBy,
        note: h.note,
        snapshot: h.snapshot,
        createdAt: h.createdAt.toISOString(),
      })),
    };
  }

  /** List all shops with plan info for the admin shops overview. */
  async listShopsWithPlans() {
    const shops = await PlansRepository.findAllShopsWithPlans();

    return shops.map((shop: any) => ({
      id: shop.id,
      name: shop.profile?.shopName ?? "Unnamed shop",
      owner: {
        fullName: shop.owner?.fullName ?? "Unknown",
        email: shop.owner?.user?.email ?? "",
      },
      status: shop.status,
      plan: shop.ShopPlan
        ? {
            tier: shop.ShopPlan.tier,
            isOnTrial: shop.ShopPlan.isOnTrial,
            gracePeriodUntil: shop.ShopPlan.gracePeriodUntil?.toISOString() ?? null,
          }
        : null,
      createdAt: shop.createdAt.toISOString(),
    }));
  }

  /** Assign or change a shop's plan tier. */
  async assignPlan(shopId: string, dto: AssignPlanDTO, adminId: string) {
    const shop = await PlansRepository.findShopById(shopId);
    if (!shop) throw new AppError("Shop not found", 404);

    return PlansRepository.transaction(async (tx: any) => {
      const existing = await PlansRepository.findPlanByShopId(shopId, tx);

      // Determine new limits
      const baseLimits = PLAN_DEFAULTS[dto.tier] ?? PLAN_DEFAULTS.basic;
      const limits =
        dto.tier === "custom" && dto.customLimits
          ? { ...baseLimits, ...dto.customLimits }
          : baseLimits;

      // Detect downgrade → set grace period
      const isDowngrade =
        existing && planRank(dto.tier) < planRank(existing.tier);
      const gracePeriodUntil =
        isDowngrade && dto.graceDays
          ? new Date(Date.now() + dto.graceDays * 86_400_000)
          : null;

      // Upsert the plan
      const plan = await PlansRepository.upsertPlan(
        shopId,
        {
          tier: dto.tier,
          ...limits,
          assignedBy: adminId,
          note: dto.note ?? null,
          gracePeriodUntil,
        },
        tx,
      );

      // Immutable audit trail
      await PlansRepository.createHistory(
        {
          planId: plan.id,
          shopId,
          fromTier: existing?.tier ?? null,
          toTier: dto.tier,
          reason: existing
            ? isDowngrade
              ? "downgrade"
              : planRank(dto.tier) > planRank(existing.tier)
              ? "upgrade"
              : "admin_assigned"
            : "admin_assigned",
          changedBy: adminId,
          note: dto.note ?? null,
          snapshot: {
            tier: plan.tier,
            maxBanners: plan.maxBanners,
            maxMenuItems: plan.maxMenuItems,
            maxCategories: plan.maxCategories,
            maxInventoryItems: plan.maxInventoryItems,
            maxOrdersPerDay: plan.maxOrdersPerDay,
            maxTeamMembers: plan.maxTeamMembers,
            gracePeriodUntil: gracePeriodUntil?.toISOString() ?? null,
          },
        },
        tx,
      );

      return {
        id: plan.id,
        shopId: plan.shopId,
        tier: plan.tier,
        maxBanners: plan.maxBanners,
        maxMenuItems: plan.maxMenuItems,
        maxCategories: plan.maxCategories,
        maxInventoryItems: plan.maxInventoryItems,
        maxOrdersPerDay: plan.maxOrdersPerDay,
        maxTeamMembers: plan.maxTeamMembers,
        gracePeriodUntil: gracePeriodUntil?.toISOString() ?? null,
        assignedBy: plan.assignedBy,
        note: plan.note,
      };
    });
  }

  /** Override individual limits on a Custom-tier plan. */
  async updateLimits(shopId: string, dto: UpdateLimitsDTO, adminId: string) {
    const existing = await PlansRepository.findPlanByShopId(shopId);
    if (!existing) throw new AppError("Shop has no plan assigned yet", 404);
    if (existing.tier !== "custom") {
      throw new AppError(
        "Limit overrides are only allowed on Custom-tier plans. Change the tier to 'custom' first.",
        400,
      );
    }

    return PlansRepository.transaction(async (tx: any) => {
      const plan = await PlansRepository.updatePlanLimits(shopId, dto, tx);

      await PlansRepository.createHistory(
        {
          planId: plan.id,
          shopId,
          fromTier: "custom",
          toTier: "custom",
          reason: "admin_assigned",
          changedBy: adminId,
          note: `Limit override: ${JSON.stringify(dto)}`,
          snapshot: {
            tier: plan.tier,
            maxBanners: plan.maxBanners,
            maxMenuItems: plan.maxMenuItems,
            maxCategories: plan.maxCategories,
            maxInventoryItems: plan.maxInventoryItems,
            maxOrdersPerDay: plan.maxOrdersPerDay,
            maxTeamMembers: plan.maxTeamMembers,
          },
        },
        tx,
      );

      return plan;
    });
  }

  /** Grant a grace period after a downgrade. */
  async grantGrace(shopId: string, dto: GrantGraceDTO, adminId: string) {
    const existing = await PlansRepository.findPlanByShopId(shopId);
    if (!existing) throw new AppError("Shop has no plan assigned yet", 404);

    const gracePeriodUntil = new Date(
      Date.now() + dto.graceDays * 86_400_000,
    );

    return PlansRepository.transaction(async (tx: any) => {
      const plan = await PlansRepository.updatePlanLimits(
        shopId,
        { gracePeriodUntil },
        tx,
      );

      await PlansRepository.createHistory(
        {
          planId: plan.id,
          shopId,
          fromTier: existing.tier,
          toTier: existing.tier,
          reason: "grace_period",
          changedBy: adminId,
          note: dto.note ?? `Grace period: ${dto.graceDays} days`,
          snapshot: {
            tier: plan.tier,
            gracePeriodUntil: gracePeriodUntil.toISOString(),
          },
        },
        tx,
      );

      return {
        ...plan,
        gracePeriodUntil: gracePeriodUntil.toISOString(),
      };
    });
  }

  /** Create or update a subscription for a shop. */
  async createSubscription(shopId: string, tier: string, billingInterval: "monthly" | "yearly" = "monthly") {
    const plan = getPlanPricing(tier);
    const amount = billingInterval === "yearly" ? plan.pricing.yearly : plan.pricing.monthly;
    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setMonth(periodEnd.getMonth() + (billingInterval === "yearly" ? 12 : 1));

    const subscription = await PaymentRepository.createOrUpdateSubscription(shopId, {
      planTier: tier,
      status: "active",
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
      billingInterval,
      amount: amount || 0,
    });

    return subscription;
  }

  /** Cancel a shop's subscription. */
  async cancelSubscription(shopId: string) {
    const sub = await PaymentRepository.getSubscription(shopId);
    if (!sub) throw new AppError("No active subscription found", 404);

    return PaymentRepository.createOrUpdateSubscription(shopId, {
      status: "cancelled",
      cancelledAt: new Date(),
    });
  }

  /** List all subscriptions with shop info. */
  async listSubscriptions(options?: { status?: string }) {
    return PaymentRepository.listSubscriptions(options);
  }

  /** Get a shop's subscription. */
  async getShopSubscription(shopId: string) {
    return PaymentRepository.getSubscription(shopId);
  }
}

export default new AdminPlansService();
