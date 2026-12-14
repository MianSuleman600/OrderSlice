export const HYBRID_PLAN_ID = "hybrid";

const KARACHI_OFFSET_MS = 5 * 60 * 60 * 1000;

/** One calendar month from the local start, clamped for short months. */
export function nextBillingMonth(start: Date, months = 1): Date {
  const local = new Date(start.getTime() + KARACHI_OFFSET_MS);
  const day = local.getUTCDate();
  local.setUTCDate(1);
  local.setUTCMonth(local.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 0)).getUTCDate();
  local.setUTCDate(Math.min(day, lastDay));
  return new Date(local.getTime() - KARACHI_OFFSET_MS);
}

export function billingBalance(paid: number, subscription: number, usage: number) {
  return paid - subscription - usage;
}

export function hybridBillingStatus(
  account: { stopAt: Date | null; trialEndsAt: Date | null },
  cycle: { endsAt: Date } | null,
  now: Date,
) {
  if (account.stopAt && now >= account.stopAt) return "stopped";
  if (account.trialEndsAt && now < account.trialEndsAt) return "trial";
  if (cycle && now < cycle.endsAt) return "active";
  return "awaiting_payment";
}

export function renewalShortfall(monthlyFeePaisa: number, balancePaisa: number) {
  return Math.max(0, monthlyFeePaisa - balancePaisa);
}
