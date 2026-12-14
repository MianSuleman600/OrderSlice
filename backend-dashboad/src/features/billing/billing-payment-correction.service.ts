import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";
import type { AuditAction, AuditContext } from "../../core/auth/auth.audit.js";
import { getPaymentCorrectionPaisa, lockBillingAccount } from "./billing.repository.js";
import { openFundedCycle } from "./billing.service.js";

async function getPayment(db: Prisma.TransactionClient, shopId: string, reference: string) {
  const payment = await db.hybridBillingPayment.findUnique({
    where: { shopId_reference: { shopId, reference } },
    select: { reference: true, amountPaisa: true, recordedAt: true },
  });
  if (!payment) throw new AppError("Payment reference was not found for this shop", 404);
  const correctionPaisa = await getPaymentCorrectionPaisa(db, shopId, reference);
  return { ...payment, currentAmountPaisa: payment.amountPaisa + correctionPaisa };
}

export function getHybridPaymentForCorrection(shopId: string, reference: string) {
  return prisma.$transaction(db => getPayment(db, shopId, reference), { isolationLevel: "RepeatableRead" });
}

type Correction = {
  requestId: string;
  reference: string;
  expectedAmountPaisa: number;
  correctedAmountPaisa: number;
  reason: string;
};

export function correctHybridPayment(
  shopId: string,
  input: Correction,
  actorId: string,
  context: Pick<AuditContext, "ipAddress" | "userAgent"> = {},
) {
  return prisma.$transaction(async db => {
    const account = await lockBillingAccount(db, shopId);
    if (!account) throw new AppError("Enable Monthly Hybrid billing for this shop first", 404);

    const { requestId, reference, expectedAmountPaisa, correctedAmountPaisa, reason } = input;
    const existing = await db.hybridBillingPaymentCorrection.findUnique({ where: { requestId } });
    if (existing) {
      if (existing.shopId !== shopId || existing.paymentReference !== reference || existing.recordedBy !== actorId
        || existing.previousAmountPaisa !== expectedAmountPaisa || existing.correctedAmountPaisa !== correctedAmountPaisa
        || existing.reason !== reason) {
        throw new AppError("This correction request ID is already in use", 409);
      }
      return { correction: existing, created: false };
    }

    const payment = await getPayment(db, shopId, reference);
    if (payment.currentAmountPaisa !== expectedAmountPaisa) {
      throw new AppError("This payment changed. Look up the receipt again before correcting it.", 409, "BILLING_PAYMENT_CHANGED");
    }
    if (correctedAmountPaisa === expectedAmountPaisa) {
      throw new AppError("Enter an amount different from the current recorded amount", 422);
    }

    const correction = await db.hybridBillingPaymentCorrection.create({ data: {
      requestId, shopId, paymentReference: reference, previousAmountPaisa: expectedAmountPaisa,
      correctedAmountPaisa, reason, recordedBy: actorId,
    } });
    // Keep any started cycle and its charge. The corrected balance controls the next cycle.
    if (correctedAmountPaisa > expectedAmountPaisa) await openFundedCycle(db, account, new Date());
    await db.authAuditLog.create({ data: {
      action: "admin.billing.payment_corrected" satisfies AuditAction,
      userId: actorId, shopId, ipAddress: context.ipAddress ?? null, userAgent: context.userAgent ?? null,
      metadata: { ...correction, recordedAt: correction.recordedAt.toISOString() },
    } });
    return { correction, created: true };
  });
}
