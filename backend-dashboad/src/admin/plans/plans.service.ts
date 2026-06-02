import { PlansRepository } from "./plans.repository.js";
import { AppError } from "../../utils/AppError.js";
import { QuotaService } from "../../services/quota.service.js";
import { PlanService, planRank } from "../../services/plan.service.js";
import { PaymentRepository } from "../../features/payments/payment.repository.js";
import type { AssignPlanDTO, UpdateLimitsDTO, GrantGraceDTO } from "./plans.schema.js";

class AdminPlansService {
  async getTierDefaults() {
    return PlanService.getTierDefaults();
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
            planTier: shop.subscription.planId,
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
        fromPlanId: h.fromPlanId,
        toPlanId: h.toPlanId,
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
            planTier: shop.subscription.planId,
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

    const planDef = await PlanService.getById(dto.tier);
    if (!planDef) throw new AppError(`Plan "${dto.tier}" not found`, 404);

    return PlansRepository.transaction(async (tx: any) => {
      const existing = await PlansRepository.findSubscriptionByShopId(shopId, tx);

      const isDowngrade = existing && planRank(dto.tier) < planRank(existing.planId);
      const gracePeriodUntil = isDowngrade && dto.graceDays
        ? new Date(Date.now() + dto.graceDays * 86_400_000)
        : null;

      const now = new Date();
      const subscription = await PlansRepository.upsertSubscription(
        shopId,
        {
          planId: dto.tier,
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
          subscriptionId: subscription.id,
          fromPlanId: existing?.planId ?? null,
          toPlanId: dto.tier,
          reason: existing
            ? isDowngrade
              ? "downgrade"
              : planRank(dto.tier) > planRank(existing.planId)
              ? "upgrade"
              : "admin_assigned"
            : "admin_assigned",
          changedBy: adminId,
          note: dto.note ?? null,
          snapshot: {
            planId: dto.tier,
            ...planDef,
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
          subscriptionId: sub.id,
          fromPlanId: existing.planId,
          toPlanId: existing.planId,
          reason: "admin_assigned",
          changedBy: adminId,
          note: `Limit override: ${JSON.stringify(dto)}`,
          snapshot: { planId: existing.planId, ...dto },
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
          subscriptionId: sub.id,
          fromPlanId: existing.planId,
          toPlanId: existing.planId,
          reason: "grace_period",
          changedBy: adminId,
          note: dto.note ?? `Grace period: ${dto.graceDays} days`,
          snapshot: { planId: existing.planId, gracePeriodUntil: gracePeriodUntil.toISOString() },
        },
        tx,
      );

      return { ...sub, gracePeriodUntil: gracePeriodUntil.toISOString() };
    });
  }

  async createSubscription(shopId: string, tier: string, billingInterval: "monthly" | "yearly" = "monthly") {
    const planDef = await PlanService.getById(tier);
    const amount = billingInterval === "yearly" ? (planDef?.pricing.yearly ?? 0) : (planDef?.pricing.monthly ?? 0);
    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setMonth(periodEnd.getMonth() + (billingInterval === "yearly" ? 12 : 1));

    const subscription = await PaymentRepository.createOrUpdateSubscription(shopId, {
      planId: tier,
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
