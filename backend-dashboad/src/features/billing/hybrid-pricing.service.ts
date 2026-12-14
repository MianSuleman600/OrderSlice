import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";

type Policy = { monthlyFeePaisa: number; orderFeePaisa: number; trialMonths: number };

export function describeHybridPricing(policy: Policy, displayFeatures: unknown) {
  const rate = new Intl.NumberFormat("en-PK", { maximumFractionDigits: 2 }).format(policy.orderFeePaisa / 100);
  const features = Array.isArray(displayFeatures)
    ? displayFeatures.filter(feature => feature?.text !== "Rs 6 per completed online order") : [];
  return {
    monthlyPrice: policy.monthlyFeePaisa / 100,
    description: "Monthly subscription plus a fixed fee per completed online order.",
    displayFeatures: [{ text: `Rs ${rate} per completed online order`, included: true }, ...features],
  };
}

export async function getHybridPricing(db: Prisma.TransactionClient = prisma, now = new Date()) {
  const policy = await db.hybridPricingPolicy.findFirst({
    where: { effectiveAt: { lte: now } }, orderBy: { effectiveAt: "desc" },
  });
  if (!policy) throw new AppError("Hybrid pricing is unavailable", 503);
  return policy;
}

export async function getHybridPricingSchedule(db: Prisma.TransactionClient = prisma, now = new Date()) {
  const [current, scheduled] = await Promise.all([
    getHybridPricing(db, now),
    db.hybridPricingPolicy.findFirst({ where: { effectiveAt: { gt: now } }, orderBy: { effectiveAt: "asc" } }),
  ]);
  return { current, scheduled };
}

// Scheduling and cancellation share a lock, while checkout reads immutable, effective terms.
export function publishHybridPricing(input: Policy & { effectiveAt?: Date | undefined }, actorId: string) {
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('orderslice:hybrid-pricing'))`;
    const now = new Date();
    const effectiveAt = input.effectiveAt ?? now;
    if (input.effectiveAt && (effectiveAt <= now || effectiveAt.getTime() > now.getTime() + 366 * 86_400_000)) {
      throw new AppError("Choose an effective time in the next year", 422);
    }
    if (await tx.hybridPricingPolicy.findFirst({ where: { effectiveAt: { gt: now } } })) {
      throw new AppError("Cancel the scheduled pricing change before publishing another", 409);
    }
    return tx.hybridPricingPolicy.create({ data: {
      effectiveAt, monthlyFeePaisa: input.monthlyFeePaisa, orderFeePaisa: input.orderFeePaisa,
      trialMonths: input.trialMonths, createdBy: actorId,
    } });
  });
}

export function cancelScheduledHybridPricing(effectiveAt: Date) {
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('orderslice:hybrid-pricing'))`;
    const result = await tx.hybridPricingPolicy.deleteMany({ where: { effectiveAt: { equals: effectiveAt, gt: new Date() } } });
    if (!result.count) throw new AppError("This pricing change is no longer scheduled", 409);
  });
}
