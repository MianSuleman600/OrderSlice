import type { BillingInterval } from "../../generated/prisma/enums.js";

export function planBillingIntervals(pricing: Record<BillingInterval, number>): BillingInterval[] {
  const intervals = ["monthly", "yearly", "lifetime"] as const;
  const offered = intervals.filter(interval => pricing[interval] > 0);
  return offered.length ? offered : [...intervals];
}

export function subscriptionPeriodEnd(start: Date, interval: BillingInterval): Date | null {
  if (interval === "lifetime") return null;

  const end = new Date(start);
  const day = end.getUTCDate();
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + (interval === "yearly" ? 12 : 1));
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
  end.setUTCDate(Math.min(day, lastDay));
  return end;
}
