import { prisma } from "../../config/prisma.js";
import { getHybridFinance } from "./billing-finance.service.js";
import { hybridBillingStatus, renewalShortfall } from "./billing.terms.js";
import { getHybridPricingSchedule } from "./hybrid-pricing.service.js";

const followUpWindowMs = 7 * 86_400_000;

export const renewalFilters = ["all", "trial_ending", "payment_needed", "ordering_paused"] as const;
type RenewalFilter = (typeof renewalFilters)[number];

type RenewalAccount = {
  startedAt: Date;
  trialEndsAt: Date | null;
  stopAt: Date | null;
};
type Pricing = { monthlyFeePaisa: number; effectiveAt: Date };

export function getRenewalFollowUp(
  account: RenewalAccount,
  cycle: { endsAt: Date } | null,
  balancePaisa: number,
  pricing: { current: Pricing; scheduled: Pricing | null },
  now: Date,
) {
  const status = hybridBillingStatus(account, cycle, now);
  const dueAt = (status === "stopped" ? account.stopAt
    : status === "trial" ? account.trialEndsAt
    : cycle?.endsAt ?? account.trialEndsAt) ?? account.startedAt;
  const upcoming = dueAt.getTime() <= now.getTime() + followUpWindowMs;
  const trialEnding = status === "trial" && upcoming;
  const scheduled = pricing.scheduled;
  const renewalFeePaisa = scheduled && scheduled.effectiveAt <= dueAt
    ? scheduled.monthlyFeePaisa : pricing.current.monthlyFeePaisa;
  // A lapsed account starts its next cycle at today's rate, not its expired rate.
  const billingStopped = status === "stopped"
    || (status !== "awaiting_payment" && account.stopAt !== null && account.stopAt <= dueAt);
  const paymentNeededPaisa = billingStopped ? null : renewalShortfall(
    status === "awaiting_payment" ? pricing.current.monthlyFeePaisa : renewalFeePaisa,
    balancePaisa,
  );
  const paymentNeeded = upcoming && (paymentNeededPaisa ?? 0) > 0;
  const orderingPaused = status === "stopped" || (status === "awaiting_payment" && paymentNeeded);
  if (!trialEnding && !paymentNeeded && !orderingPaused) return null;

  return {
    status, dueAt, availableCreditPaisa: Math.max(0, balancePaisa), paymentNeededPaisa,
    trialEnding, paymentNeeded, orderingPaused, stopAt: account.stopAt,
  };
}

export function listHybridRenewals(input: { filter: RenewalFilter; search: string; page: number; limit: number }) {
  return prisma.$transaction(async db => {
    const now = new Date();
    const accounts = await db.hybridBillingAccount.findMany({
      where: { shop: { deletedAt: null, status: "active" } },
      select: {
        shopId: true, startedAt: true, trialEndsAt: true, stopAt: true,
        shop: { select: { profile: { select: { shopName: true } } } },
        cycles: { orderBy: { startsAt: "desc" }, take: 1, select: { endsAt: true } },
      },
    });
    if (!accounts.length) return { rows: [], page: 1, totalPages: 1, total: 0 };

    const [pricing, finance] = await Promise.all([getHybridPricingSchedule(db, now), getHybridFinance(undefined, db)]);
    const balances = new Map(finance.shops.map(shop => [shop.shopId, shop.availableCreditPaisa - shop.outstandingPaisa]));
    const search = input.search.toLowerCase();
    const rows = accounts.flatMap(account => {
      const shopName = account.shop.profile?.shopName ?? "Unnamed shop";
      if (!shopName.toLowerCase().includes(search)) return [];
      const followUp = getRenewalFollowUp(account, account.cycles[0] ?? null, balances.get(account.shopId) ?? 0, pricing, now);
      if (!followUp) return [];
      const { filter } = input;
      if (filter === "trial_ending" && !followUp.trialEnding) return [];
      if (filter === "payment_needed" && !followUp.paymentNeeded) return [];
      if (filter === "ordering_paused" && !followUp.orderingPaused) return [];
      return [{ shopId: account.shopId, shopName, ...followUp }];
    }).sort((a, b) => Number(b.orderingPaused) - Number(a.orderingPaused)
      || a.dueAt.getTime() - b.dueAt.getTime() || a.shopId.localeCompare(b.shopId));

    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / input.limit));
    const page = Math.min(input.page, totalPages);
    return { rows: rows.slice((page - 1) * input.limit, page * input.limit), page, totalPages, total };
  }, { isolationLevel: "RepeatableRead" });
}
