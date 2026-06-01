import { PlansRepository } from "./plans.repository.js";
import { AppError } from "../../utils/AppError.js";
import { QuotaService } from "../../services/quota.service.js";
import { PLAN_DEFAULTS, planRank, PLAN_PRICING } from "../../config/plan-defaults.js";
import { PaymentRepository } from "../../features/payments/payment.repository.js";
import type { AssignPlanDTO, UpdateLimitsDTO, GrantGraceDTO } from "./plans.schema.js";

class AdminPlansService {
  getTierDefaults() {
    return Object.values(PLAN_PRICING).sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));
  }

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
      plan: shop.subscription
        ? {
            id: shop.subscription.id,
            planTier: shop.subscription.planTier,
            status: shop.subscription.status,
            amount: shop.subscription.amount,
            currency: shop.subscription.currency,
            billingInterval: shop.subscription.billingInterval,
            currentPeriodStart: shop.subscription.currentPeriodStart.toISOString(),
            currentPeriodEnd: shop.subscription.currentPeriodEnd?.toISOString() ?? null,
            orderCount: shop.subscription.orderCount,
            billingCycleStart: shop.subscription.billingCycleStart.toISOString(),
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
      subscription: shop.subscription
        ? {
            planTier: shop.subscription.planTier,
            status: shop.subscription.status,
            orderCount: shop.subscription.orderCount,
          }
        : null,
      createdAt: shop.createdAt.toISOString(),
    }));
  }

  async assignPlan(shopId: string, dto: AssignPlanDTO, adminId: string) {
    const shop = await PlansRepository.findShopById(shopId);
    if (!shop) throw new AppError("Shop not found", 404);

    return PlansRepository.transaction(async (tx: any) => {
      const existing = await PlansRepository.findSubscriptionByShopId(shopId, tx);
      const baseLimits = PLAN_DEFAULTS[dto.tier] ?? PLAN_DEFAULTS.monthly;

      const isDowngrade = existing && planRank(dto.tier) < planRank(existing.planTier);
      const gracePeriodUntil = isDowngrade && dto.graceDays
        ? new Date(Date.now() + dto.graceDays * 86_400_000)
        : null;

      const now = new Date();
      const subscription = await PlansRepository.upsertSubscription(
        shopId,
        {
          planTier: dto.tier,
          status: "active",
          currentPeriodStart: now,
          currentPeriodEnd: gracePeriodUntil && !dto.graceDays ? null
            : dto.tier === "lifetime" ? null
            : new Date(now.getTime() + 30 * 86_400_000 * (dto.tier === "yearly" ? 12 : 1)),
          billingInterval: dto.tier === "lifetime" ? "lifetime"
            : dto.tier === "yearly" ? "yearly"
            : "monthly",
          billingCycleStart: now,
          ...(dto.customLimits ? { ...dto.customLimits } : {}),
        } as any,
        tx,
      );

      await PlansRepository.createHistory(
        {
          shopId,
          planId: subscription.id,
          fromTier: existing?.planTier ?? null,
          toTier: dto.tier,
          reason: existing
            ? isDowngrade
              ? "downgrade"
              : planRank(dto.tier) > planRank(existing.planTier)
              ? "upgrade"
              : "admin_assigned"
            : "admin_assigned",
          changedBy: adminId,
          note: dto.note ?? null,
          snapshot: {
            planTier: subscription.planTier,
            ...baseLimits,
            gracePeriodUntil: gracePeriodUntil?.toISOString() ?? null,
          },
        },
        tx,
      );

      return subscription;
    });
  }

  async updateLimits(shopId: string, dto: UpdateLimitsDTO, adminId: string) {
    const existing = await PlansRepository.findSubscriptionByShopId(shopId);
    if (!existing) throw new AppError("Shop has no subscription yet", 404);

    return PlansRepository.transaction(async (tx: any) => {
      const sub = await PlansRepository.upsertSubscription(shopId, dto as any, tx);

      await PlansRepository.createHistory(
        {
          shopId,
          planId: sub.id,
          fromTier: existing.planTier,
          toTier: existing.planTier,
          reason: "admin_assigned",
          changedBy: adminId,
          note: `Limit override: ${JSON.stringify(dto)}`,
          snapshot: { planTier: existing.planTier, ...dto },
        },
        tx,
      );

      return sub;
    });
  }

  async grantGrace(shopId: string, dto: GrantGraceDTO, adminId: string) {
    const existing = await PlansRepository.findSubscriptionByShopId(shopId);
    if (!existing) throw new AppError("Shop has no subscription yet", 404);

    const gracePeriodUntil = new Date(Date.now() + dto.graceDays * 86_400_000);

    return PlansRepository.transaction(async (tx: any) => {
      const sub = await PlansRepository.upsertSubscription(
        shopId,
        { currentPeriodEnd: gracePeriodUntil } as any,
        tx,
      );

      await PlansRepository.createHistory(
        {
          shopId,
          planId: sub.id,
          fromTier: existing.planTier,
          toTier: existing.planTier,
          reason: "grace_period",
          changedBy: adminId,
          note: dto.note ?? `Grace period: ${dto.graceDays} days`,
          snapshot: { planTier: existing.planTier, gracePeriodUntil: gracePeriodUntil.toISOString() },
        },
        tx,
      );

      return { ...sub, gracePeriodUntil: gracePeriodUntil.toISOString() };
    });
  }

  async createSubscription(shopId: string, tier: string, billingInterval: "monthly" | "yearly" = "monthly") {
    const plan = PLAN_PRICING[tier];
    const amount = billingInterval === "yearly" ? plan?.pricing.yearly ?? 0 : plan?.pricing.monthly ?? 0;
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

  async cancelSubscription(shopId: string) {
    const sub = await PaymentRepository.getSubscription(shopId);
    if (!sub) throw new AppError("No active subscription found", 404);

    return PaymentRepository.createOrUpdateSubscription(shopId, {
      status: "cancelled",
      cancelledAt: new Date(),
    });
  }

  async listSubscriptions(options?: { status?: string }) {
    return PaymentRepository.listSubscriptions(options);
  }

  async getShopSubscription(shopId: string) {
    return PaymentRepository.getSubscription(shopId);
  }
}

export default new AdminPlansService();
