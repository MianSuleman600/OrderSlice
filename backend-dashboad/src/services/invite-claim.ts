import type { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../utils/AppError.js";
import { planBillingIntervals, subscriptionPeriodEnd } from "./subscription-period.js";
import { HYBRID_PLAN_ID } from "../features/billing/billing.terms.js";

import { getHybridPricing } from "../features/billing/hybrid-pricing.service.js";

export async function lockInvitedLead(tx: Prisma.TransactionClient, leadId: string) {
  await tx.$queryRaw`SELECT id FROM "Lead" WHERE id = ${leadId} FOR UPDATE`;
  const lead = await tx.lead.findUnique({ where: { id: leadId } });
  if (!lead) throw new AppError("Lead not found", 404);
  if (lead.status === "converted") throw new AppError("This lead has already registered", 409);
  if (lead.status === "rejected") throw new AppError("This lead has been rejected", 409);
  return lead;
}

export async function claimOwnerInvite(tx: Prisma.TransactionClient, inviteId: string, leadId: string, email: string) {
  const lead = await lockInvitedLead(tx, leadId);
  if (lead.email.toLowerCase() !== email.toLowerCase()) {
    throw new AppError("The email address does not match the invited address", 400);
  }
  const claim = await tx.invite.updateMany({
    where: { id: inviteId, leadId, used: false, expiresAt: { gt: new Date() } },
    data: { used: true },
  });
  if (claim.count !== 1) throw new AppError("This invite is no longer active", 409);
  return lead;
}

export async function invitedSubscriptionTerms(tx: Prisma.TransactionClient, lead: Awaited<ReturnType<typeof lockInvitedLead>>) {
  const planId = lead.finalPlanId ?? lead.planId ?? "monthly";
  const plan = await tx.plan.findUnique({ where: { id: planId } });
  if (!plan) throw new AppError("The selected plan is no longer available. Ask for a new invite.", 409);

  const currentPeriodStart = new Date();
  if (planId === HYBRID_PLAN_ID) {
    const pricing = await getHybridPricing(tx, currentPeriodStart);
    return {
      planId, billingInterval: "monthly" as const, currency: "PKR", amount: pricing.monthlyFeePaisa / 100,
      currentPeriodStart, currentPeriodEnd: null, billingCycleStart: currentPeriodStart,
    };
  }
  const pricing = { monthly: Number(plan.monthlyPrice), yearly: Number(plan.yearlyPrice), lifetime: Number(plan.lifetimePrice) };
  const billingInterval = lead.billingInterval ?? planBillingIntervals(pricing)[0]!;
  return {
    planId, billingInterval, currency: plan.currency,
    amount: lead.finalAmount ?? pricing[billingInterval],
    currentPeriodStart,
    currentPeriodEnd: subscriptionPeriodEnd(currentPeriodStart, billingInterval),
    billingCycleStart: currentPeriodStart,
  };
}
