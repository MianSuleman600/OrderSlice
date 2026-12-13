import { PlansRepository } from "./plans.repository.js";
import { AppError } from "../../utils/AppError.js";
import { QuotaService } from "../../services/quota.service.js";
import { PlanService } from "../../services/plan.service.js";
import { enableHybridBilling, stopHybridBilling } from "../../features/billing/billing.service.js";
import { HYBRID_PLAN_ID } from "../../features/billing/billing.terms.js";
import { planBillingIntervals, subscriptionPeriodEnd } from "../../services/subscription-period.js";
import type { BillingInterval } from "../../../generated/prisma/enums.js";
import type { AssignPlanDTO, UpdateLimitsDTO, GrantGraceDTO, PlanListQueryDTO, SubscriptionListQueryDTO } from "./plans.schema.js";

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

  async listShopsWithPlans(query: PlanListQueryDTO) {
    const skip = (query.page - 1) * query.limit;
    const { rows, total } = await PlansRepository.findAllShopsWithPlans({
      skip,
      take: query.limit,
    });

    const shops = rows.map((shop: any) => ({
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

    return {
      shops,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async assignPlan(shopId: string, dto: AssignPlanDTO, adminId: string) {
    const shop = await PlansRepository.findShopById(shopId);
    if (!shop) throw new AppError("Shop not found", 404);
    if (dto.tier === HYBRID_PLAN_ID) {
      if ((dto.billingInterval && dto.billingInterval !== "monthly") || dto.graceDays || dto.customLimits) {
        throw new AppError("Use Shop Billing to set the Hybrid plan or its trial", 400);
      }
      await enableHybridBilling(shopId, false);
      return PlansRepository.findSubscriptionByShopId(shopId);
    }

    const planDef = await PlanService.getById(dto.tier);
    if (!planDef) throw new AppError(`Plan "${dto.tier}" not found`, 404);

    return PlansRepository.transaction(async (tx: any) => {
      await tx.$queryRaw`SELECT id FROM "Shop" WHERE id = ${shopId} FOR UPDATE`;
      const existing = await PlansRepository.findSubscriptionByShopId(shopId, tx);
      if (existing?.planId === HYBRID_PLAN_ID) throw new AppError("Manage Monthly Hybrid from Shop Billing", 409);

      const intervals = planBillingIntervals(planDef.pricing);
      const billingInterval = dto.billingInterval ?? intervals[0]!;
      if (!intervals.includes(billingInterval)) {
        throw new AppError("This plan is not offered for the selected billing interval", 400);
      }

      const previousPlan = existing ? await PlanService.getById(existing.planId) : null;
      const isDowngrade = Boolean(previousPlan && planDef.priority < previousPlan.priority);
      const now = new Date();
      const gracePeriodUntil = isDowngrade && dto.graceDays
        ? new Date(now.getTime() + dto.graceDays * 86_400_000)
        : null;
      const periodEnd = subscriptionPeriodEnd(now, billingInterval);

      const subscription = await PlansRepository.upsertSubscription(
        shopId,
        {
          planId: dto.tier,
          status: "active",
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          billingInterval,
          amount: planDef.pricing[billingInterval],
          currency: planDef.pricing.currency,
          cancelledAt: null,
          billingCycleStart: existing?.billingCycleStart ?? now,
          gracePeriodUntil: gracePeriodUntil,
          gracePlanId: gracePeriodUntil ? existing!.planId : null,
          ...(dto.customLimits ? { ...dto.customLimits } : {}),
        } as any,
        tx,
      );

      await PlansRepository.createHistory(
        {
          id: crypto.randomUUID(),
          shopId,
          subscriptionId: subscription.id,
          fromPlanId: existing?.planId ?? null,
          toPlanId: dto.tier,
          reason: existing
            ? isDowngrade
              ? "downgrade"
              : previousPlan && planDef.priority > previousPlan.priority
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
          id: crypto.randomUUID(),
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
    return PlansRepository.transaction(async (tx: any) => {
      await tx.$queryRaw`SELECT id FROM "Subscription" WHERE "shopId" = ${shopId} FOR UPDATE`;
      const existing = await PlansRepository.findSubscriptionByShopId(shopId, tx);
      if (existing?.planId === HYBRID_PLAN_ID) throw new AppError("Manage Monthly Hybrid from Shop Billing", 409);
      if (!existing) throw new AppError("Shop has no subscription yet", 404);
      if (existing.billingInterval === "lifetime" || existing.status === "cancelled") {
        throw new AppError("This subscription cannot be extended", 409);
      }
      const start = Math.max(existing.currentPeriodEnd?.getTime() ?? 0, Date.now());
      const currentPeriodEnd = new Date(start + dto.graceDays * 86_400_000);
      const sub = await PlansRepository.upsertSubscription(
        shopId,
        { currentPeriodEnd, status: "active" },
        tx,
      );

      await PlansRepository.createHistory(
        {
          id: crypto.randomUUID(),
          shopId,
          subscriptionId: sub.id,
          fromPlanId: existing.planId,
          toPlanId: existing.planId,
          reason: "grace_period",
          changedBy: adminId,
          note: dto.note ?? `Grace period: ${dto.graceDays} days`,
          snapshot: { planId: existing.planId, currentPeriodEnd: currentPeriodEnd.toISOString() },
        },
        tx,
      );

      return sub;
    });
  }

  async createSubscription(shopId: string, tier: string, adminId: string, billingInterval?: BillingInterval) {
    return this.assignPlan(shopId, { tier, ...(billingInterval && { billingInterval }) }, adminId);
  }

  async cancelSubscription(shopId: string) {
    const cancelled = await PlansRepository.transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Shop" WHERE id = ${shopId} FOR UPDATE`;
      const sub = await PlansRepository.findSubscriptionByShopId(shopId, tx);
      if (!sub) throw new AppError("No active subscription found", 404);
      if (sub.planId === HYBRID_PLAN_ID) return null;
      return PlansRepository.upsertSubscription(shopId, {
        status: "cancelled",
        cancelledAt: new Date(),
      }, tx);
    });
    return cancelled ?? stopHybridBilling(shopId);
  }

  async listSubscriptions(query: SubscriptionListQueryDTO) {
    const skip = (query.page - 1) * query.limit;
    const { rows, total } = await PlansRepository.findAllSubscriptions({
      skip,
      take: query.limit,
      status: query.status,
    });

    return {
      subscriptions: rows,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async getShopSubscription(shopId: string) {
    return PlansRepository.findSubscriptionByShopId(shopId);
  }
}

export default new AdminPlansService();
