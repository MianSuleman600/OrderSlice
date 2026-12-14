import type { HybridBillingAccount, Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { getBillingTotals, latestBillingCycle, lockBillingAccount } from "./billing.repository.js";
import { billingBalance, hybridBillingStatus, HYBRID_PLAN_ID, nextBillingMonth, renewalShortfall } from "./billing.terms.js";

import { getHybridPricing } from "./hybrid-pricing.service.js";

type Db = Prisma.TransactionClient;

function inTrial(account: HybridBillingAccount, now: Date) {
  return account.trialEndsAt !== null && now < account.trialEndsAt;
}

async function getLockedAccount(tx: Db, shopId: string) {
  const account = await lockBillingAccount(tx, shopId);
  if (!account) throw new AppError("Enable Monthly Hybrid billing for this shop first", 404);
  return account;
}

/** A paid month starts only when the credit has cleared the base fee and existing usage. */
export async function openFundedCycle(tx: Db, account: HybridBillingAccount, now: Date, monthlyFeePaisa?: number) {
  if ((account.stopAt && now >= account.stopAt) || inTrial(account, now)) return null;
  const cycle = await latestBillingCycle(tx, account.shopId);
  if (cycle && now < cycle.endsAt) return cycle;
  const fee = monthlyFeePaisa ?? (await getHybridPricing(tx, now)).monthlyFeePaisa;
  const totals = await getBillingTotals(tx, account.shopId, null);
  if (billingBalance(totals.paid, totals.subscription, totals.usage.amount) < fee) return null;

  const created = await tx.hybridBillingCycle.create({ data: {
    shopId: account.shopId, startsAt: now, endsAt: nextBillingMonth(now), feePaisa: fee,
  } });
  await tx.subscription.updateMany({ where: { shopId: account.shopId, planId: HYBRID_PLAN_ID },
    data: { amount: fee / 100, currentPeriodStart: now } });
  return created;
}

export async function enableHybridBilling(shopId: string, freeTrial: boolean) {
  return prisma.$transaction(async tx => {
    const [shop] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Shop" WHERE id = ${shopId} AND "deletedAt" IS NULL FOR UPDATE`;
    if (!shop) throw new AppError("Shop not found", 404);
    if (await tx.hybridBillingAccount.findUnique({ where: { shopId } })) {
      throw new AppError("Monthly Hybrid billing is already enabled", 409);
    }
    const now = new Date();
    const pricing = await getHybridPricing(tx, now);
    if (freeTrial && pricing.trialMonths === 0) throw new AppError("New free trials are disabled", 409);
    const terms = {
      planId: HYBRID_PLAN_ID, status: "active" as const, amount: pricing.monthlyFeePaisa / 100,
      billingInterval: "monthly" as const, currency: "PKR", currentPeriodStart: now,
      currentPeriodEnd: null, cancelledAt: null, gracePeriodUntil: null, gracePlanId: null,
    };
    await tx.subscription.upsert({ where: { shopId }, create: { shopId, ...terms }, update: terms });
    return tx.hybridBillingAccount.create({ data: { shopId, startedAt: now, trialEndsAt: freeTrial ? nextBillingMonth(now, pricing.trialMonths) : null } });
  });
}

export async function startHybridTrial(shopId: string) {
  return prisma.$transaction(async tx => {
    const account = await getLockedAccount(tx, shopId);
    if (account.trialEndsAt || account.stopAt) throw new AppError("This shop cannot start another free trial", 409);
    const [cycle, payment, order] = await Promise.all([
      latestBillingCycle(tx, shopId), tx.hybridBillingPayment.findFirst({ where: { shopId } }),
      tx.hybridBillingOrder.findFirst({ where: { shopId } }),
    ]);
    if (cycle || payment || order) throw new AppError("The trial must start before the first payment or hybrid order", 409);
    const now = new Date();
    const { trialMonths } = await getHybridPricing(tx, now);
    if (trialMonths === 0) throw new AppError("New free trials are disabled", 409);
    return tx.hybridBillingAccount.update({ where: { shopId }, data: { trialEndsAt: nextBillingMonth(now, trialMonths) } });
  });
}

export async function stopHybridBilling(shopId: string) {
  return prisma.$transaction(async tx => {
    const account = await getLockedAccount(tx, shopId);
    if (account.stopAt) return account;
    const now = new Date();
    const cycle = await latestBillingCycle(tx, shopId);
    const stopAt = new Date(Math.max(now.getTime(), account.trialEndsAt?.getTime() ?? 0, cycle?.endsAt.getTime() ?? 0));
    return tx.hybridBillingAccount.update({ where: { shopId }, data: { stopAt } });
  });
}

export async function resumeHybridBilling(shopId: string) {
  return prisma.$transaction(async tx => {
    const account = await getLockedAccount(tx, shopId);
    if (!account.stopAt) return account;
    const resumed = await tx.hybridBillingAccount.update({ where: { shopId }, data: { stopAt: null } });
    await openFundedCycle(tx, resumed, new Date());
    return resumed;
  });
}

export async function recordHybridPayment(shopId: string, input: { reference: string; amountPaisa: number }, actorId: string) {
  return prisma.$transaction(async tx => {
    const account = await getLockedAccount(tx, shopId);
    const key = { shopId_reference: { shopId, reference: input.reference } };
    const existing = await tx.hybridBillingPayment.findUnique({ where: key });
    if (existing) {
      if (existing.amountPaisa !== input.amountPaisa) throw new AppError("This payment reference was already used for a different amount", 409);
      return { payment: existing, created: false };
    }
    const payment = await tx.hybridBillingPayment.create({ data: { shopId, ...input, recordedBy: actorId } });
    await openFundedCycle(tx, account, new Date());
    return { payment, created: true };
  });
}

export async function recordHybridCashRefund(shopId: string, orderId: string, reference: string) {
  return prisma.$transaction(async tx => {
    await getLockedAccount(tx, shopId);
    const result = await tx.hybridBillingOrder.updateMany({ where: {
      shopId, orderId, cashRefundedAt: null,
      order: {
        status: "delivered", deletedAt: null, OR: [{ paymentType: "cash" }, { paymentType: null }],
        paymentTransactions: { none: { status: { in: ["succeeded", "refunded", "partially_refunded"] } } },
      },
    }, data: { cashRefundedAt: new Date(), cashRefundReference: reference } });
    if (result.count) return true;
    const already = await tx.hybridBillingOrder.findFirst({ where: { shopId, orderId, cashRefundReference: reference } });
    if (!already) throw new AppError("Use a delivered cash order from this shop that has not already been fully refunded", 422);
    return false;
  });
}

export function getHybridBilling(shopId: string) {
  return prisma.$transaction(async db => {
    const account = await db.hybridBillingAccount.findUnique({ where: { shopId } });
    if (!account) return null;
    const now = new Date();
    const [cycle, pricing] = await Promise.all([latestBillingCycle(db, shopId), getHybridPricing(db, now)]);
    const totals = await getBillingTotals(db, shopId, cycle);
    const balance = billingBalance(totals.paid, totals.subscription, totals.usage.amount);
    const status = hybridBillingStatus(account, cycle, now);
    const renewAt = status === "active" ? cycle?.endsAt : status === "trial" ? account.trialEndsAt : null;
    const renewalPricing = renewAt ? await getHybridPricing(db, renewAt) : pricing;
    let canStartTrial = false;
    if (pricing.trialMonths > 0 && !account.trialEndsAt && !account.stopAt && !cycle && totals.paid === 0) {
      const [payment, order] = await Promise.all([
        db.hybridBillingPayment.findFirst({ where: { shopId }, select: { reference: true } }),
        db.hybridBillingOrder.findFirst({ where: { shopId }, select: { orderId: true } }),
      ]);
      canStartTrial = !payment && !order;
    }
    return {
      ...account, cycle, status,
      monthlyFeePaisa: pricing.monthlyFeePaisa, orderFeePaisa: pricing.orderFeePaisa, trialMonths: pricing.trialMonths,
      renewalMonthlyFeePaisa: renewalPricing.monthlyFeePaisa,
      canStartTrial,
      balancePaisa: balance, paidPaisa: totals.paid,
      subscriptionPaisa: totals.subscription, orderFeesPaisa: totals.usage.amount,
      billedOrders: totals.usage.orders, cycleOrders: totals.usage.periodOrders, cycleOrderFeesPaisa: totals.usage.periodAmount,
      amountToStartPaisa: status === "awaiting_payment" ? renewalShortfall(pricing.monthlyFeePaisa, balance) : 0,
    };
  }, { isolationLevel: "RepeatableRead" });
}

/** A read-only availability check for the shop page and cart; checkout rechecks under its transaction. */
export async function canAcceptHybridOrders(shopId: string) {
  const account = await prisma.hybridBillingAccount.findUnique({ where: { shopId } });
  if (!account) return true;
  const now = new Date();
  if (account.stopAt && now >= account.stopAt) return false;
  if (inTrial(account, now)) return true;
  const cycle = await latestBillingCycle(prisma, shopId);
  if (cycle && now < cycle.endsAt) return true;
  const [totals, pricing] = await Promise.all([getBillingTotals(prisma, shopId, null), getHybridPricing(prisma, now)]);
  return renewalShortfall(pricing.monthlyFeePaisa, billingBalance(totals.paid, totals.subscription, totals.usage.amount)) === 0;
}

/** null is the legacy fee policy; zero is a waived Hybrid order. */
export async function prepareHybridOrder(tx: Db, shopId: string): Promise<number | null> {
  // Serialize the cutover so a checkout cannot use legacy terms after the shop switches.
  await tx.$queryRaw`SELECT id FROM "Shop" WHERE id = ${shopId} FOR KEY SHARE`;
  const found = await tx.hybridBillingAccount.findUnique({ where: { shopId }, select: { shopId: true } });
  if (!found) return null;
  const account = await getLockedAccount(tx, shopId);
  const now = new Date();
  if (!account.stopAt || now < account.stopAt) {
    if (inTrial(account, now)) return 0;
    const pricing = await getHybridPricing(tx, now);
    if (await openFundedCycle(tx, account, now, pricing.monthlyFeePaisa)) return pricing.orderFeePaisa;
  }
  throw new AppError("This restaurant is not accepting online orders right now", 409, "SHOP_BILLING_INACTIVE");
}
