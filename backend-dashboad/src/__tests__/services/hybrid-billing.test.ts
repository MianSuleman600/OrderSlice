import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Prisma } from "../../../generated/prisma/client.js";
import { getHybridBilling, prepareHybridOrder, recordHybridPayment } from "../../features/billing/billing.service.js";
import { correctHybridPayment } from "../../features/billing/billing-payment-correction.service.js";
import { getBillingTotals } from "../../features/billing/billing.repository.js";
import { billingBalance, nextBillingMonth } from "../../features/billing/billing.terms.js";
import { describeHybridPricing } from "../../features/billing/hybrid-pricing.service.js";

const db = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  hybridBillingAccount: { findUnique: vi.fn() },
  hybridBillingCycle: { findFirst: vi.fn(), create: vi.fn(), aggregate: vi.fn() },
  hybridBillingPayment: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), aggregate: vi.fn() },
  hybridBillingOrder: { findFirst: vi.fn() },
  hybridBillingPaymentCorrection: { findUnique: vi.fn(), create: vi.fn(), aggregate: vi.fn() },
  authAuditLog: { create: vi.fn() },
  hybridPricingPolicy: { findFirst: vi.fn() },
  subscription: { updateMany: vi.fn() },
}));
vi.mock("../../config/prisma.js", () => ({
  prisma: { ...db, $transaction: async (callback: (tx: typeof db) => unknown) => callback(db) },
}));

const shopId = "shop-1";
const tx = db as unknown as Prisma.TransactionClient;

describe("monthly Hybrid billing", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    db.hybridBillingAccount.findUnique.mockResolvedValue({ shopId, trialEndsAt: null, stopAt: null });
    db.hybridBillingCycle.findFirst.mockResolvedValue(null);
    db.hybridBillingCycle.aggregate.mockResolvedValue({ _sum: { feePaisa: 139_900 } });
    db.hybridBillingPayment.aggregate.mockResolvedValue({ _sum: { amountPaisa: 139_900 } });
    db.hybridBillingPaymentCorrection.aggregate.mockResolvedValue({ _sum: { previousAmountPaisa: null, correctedAmountPaisa: null } });
    db.hybridPricingPolicy.findFirst.mockResolvedValue({ monthlyFeePaisa: 139_900, orderFeePaisa: 600, trialMonths: 1 });
    db.$queryRaw.mockResolvedValue([{ amount: 600, orders: 1, periodOrders: 0, periodAmount: 0 }]);
  });

  it("uses the Pakistan calendar and clamps short months", () => {
    expect(nextBillingMonth(new Date("2026-01-30T20:15:00Z")).toISOString()).toBe("2026-02-27T20:15:00.000Z");
    expect(nextBillingMonth(new Date("2028-01-31T12:00:00Z")).toISOString()).toBe("2028-02-29T12:00:00.000Z");
  });

  it("calculates the balance after the base fee and 50 paid-period orders", () => {
    expect(billingBalance(139_900, 139_900, 50 * 600)).toBe(-30_000);
  });

  it("uses the effective policy to replace the legacy price and fee copy on the public catalog", () => {
    const presentation = describeHybridPricing({ monthlyFeePaisa: 159_900, orderFeePaisa: 825, trialMonths: 2 }, [
      { text: "Rs 6 per completed online order", included: true },
      { text: "Keep your POS and delivery setup", included: true },
    ]);
    expect(presentation.monthlyPrice).toBe(1599);
    expect(presentation.displayFeatures).toEqual([
      { text: "Rs 8.25 per completed online order", included: true },
      { text: "Keep your POS and delivery setup", included: true },
    ]);
  });

  it("leaves legacy fee selection to a checkout without a Hybrid account", async () => {
    db.hybridBillingAccount.findUnique.mockResolvedValue(null);
    expect(await prepareHybridOrder(tx, shopId)).toBeNull();
  });

  it("captures the trial waiver when an order is accepted", async () => {
    db.hybridBillingAccount.findUnique.mockResolvedValue({
      shopId, trialEndsAt: new Date(Date.now() + 60_000), stopAt: null,
    });
    expect(await prepareHybridOrder(tx, shopId)).toBe(0);
    expect(db.hybridBillingCycle.create).not.toHaveBeenCalled();
  });

  it("charges the fixed order fee during an active paid month", async () => {
    db.hybridBillingCycle.findFirst.mockResolvedValue({ endsAt: new Date(Date.now() + 60_000) });
    expect(await prepareHybridOrder(tx, shopId)).toBe(600);
    expect(db.hybridBillingCycle.create).not.toHaveBeenCalled();
  });

  it("applies the effective order rate during an already prepaid month without repricing that month", async () => {
    db.hybridPricingPolicy.findFirst.mockResolvedValue({ monthlyFeePaisa: 159_900, orderFeePaisa: 800, trialMonths: 2 });
    db.hybridBillingCycle.findFirst.mockResolvedValue({ feePaisa: 139_900, endsAt: new Date(Date.now() + 60_000) });

    expect(await prepareHybridOrder(tx, shopId)).toBe(800);
    expect(db.hybridPricingPolicy.findFirst).toHaveBeenCalledWith({
      where: { effectiveAt: { lte: expect.any(Date) } }, orderBy: { effectiveAt: "desc" },
    });
    expect(db.hybridBillingCycle.create).not.toHaveBeenCalled();
    expect(db.subscription.updateMany).not.toHaveBeenCalled();
  });

  it("uses the effective base price when credit is tested for renewal", async () => {
    db.hybridPricingPolicy.findFirst.mockResolvedValue({ monthlyFeePaisa: 159_900, orderFeePaisa: 800, trialMonths: 1 });
    db.hybridBillingPayment.aggregate.mockResolvedValue({ _sum: { amountPaisa: 280_400 } });
    await expect(prepareHybridOrder(tx, shopId)).rejects.toMatchObject({ code: "SHOP_BILLING_INACTIVE" });

    db.hybridBillingPayment.aggregate.mockResolvedValue({ _sum: { amountPaisa: 300_400 } });
    db.hybridBillingCycle.create.mockResolvedValue({ shopId });
    expect(await prepareHybridOrder(tx, shopId)).toBe(800);
    expect(db.hybridBillingCycle.create).toHaveBeenCalledWith({ data: expect.objectContaining({ feePaisa: 159_900 }) });
    expect(db.subscription.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ amount: 1599 }) }));
  });

  it("requires the base fee and outstanding usage before opening the next month", async () => {
    db.hybridBillingPayment.aggregate.mockResolvedValue({ _sum: { amountPaisa: 279_800 } });
    await expect(prepareHybridOrder(tx, shopId)).rejects.toMatchObject({ code: "SHOP_BILLING_INACTIVE" });
    expect(db.hybridBillingCycle.create).not.toHaveBeenCalled();

    db.hybridBillingPayment.aggregate.mockResolvedValue({ _sum: { amountPaisa: 280_400 } });
    db.hybridBillingCycle.create.mockResolvedValue({ shopId });
    expect(await prepareHybridOrder(tx, shopId)).toBe(600);
    expect(db.hybridBillingCycle.create).toHaveBeenCalledOnce();
  });

  it("honors a scheduled stop without opening a new paid month", async () => {
    db.hybridBillingAccount.findUnique.mockResolvedValue({
      shopId, trialEndsAt: null, stopAt: new Date(Date.now() - 60_000),
    });
    await expect(prepareHybridOrder(tx, shopId)).rejects.toMatchObject({ code: "SHOP_BILLING_INACTIVE" });
    expect(db.hybridBillingCycle.create).not.toHaveBeenCalled();
  });

  it("supports receipt retries and rejects a reused reference with a different amount", async () => {
    const payment = { reference: "receipt-1", amountPaisa: 139_900 };
    db.hybridBillingPayment.findUnique.mockResolvedValue(payment);
    await expect(recordHybridPayment(shopId, payment, "admin-1")).resolves.toEqual({ payment, created: false });
    await expect(recordHybridPayment(shopId, { ...payment, amountPaisa: 140_000 }, "admin-1")).rejects.toMatchObject({ statusCode: 409 });
    expect(db.hybridBillingPayment.create).not.toHaveBeenCalled();
  });

  const correction = {
    requestId: "68ddf4d8-9919-45b9-8bbc-62f85778ec60", reference: "receipt-1",
    expectedAmountPaisa: 139_900, correctedAmountPaisa: 100_000, reason: "Corrected to match vendor receipt",
  };

  function mockStoredCorrection(input: typeof correction) {
    const stored = {
      requestId: input.requestId, shopId, paymentReference: input.reference,
      previousAmountPaisa: input.expectedAmountPaisa, correctedAmountPaisa: input.correctedAmountPaisa,
      reason: input.reason, recordedBy: "admin-1", recordedAt: new Date(),
    };
    db.hybridBillingPayment.findUnique.mockResolvedValue({ reference: input.reference, amountPaisa: 139_900 });
    db.hybridBillingPaymentCorrection.create.mockResolvedValue(stored);
    return stored;
  }

  it("records the ledger and audit entry together, retaining the active cycle and enforcing its next renewal", async () => {
    const stored = mockStoredCorrection(correction);
    db.hybridBillingCycle.findFirst.mockResolvedValue({ endsAt: new Date(Date.now() + 60_000) });
    await expect(correctHybridPayment(shopId, correction, "admin-1")).resolves.toEqual({ correction: stored, created: true });
    expect(db.authAuditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({
      action: "admin.billing.payment_corrected", userId: "admin-1",
      metadata: expect.objectContaining({ previousAmountPaisa: 139_900, correctedAmountPaisa: 100_000, reason: correction.reason }),
    }) });
    expect(db.hybridBillingPayment.create).not.toHaveBeenCalled();
    expect(await prepareHybridOrder(tx, shopId)).toBe(600);
    db.hybridBillingPaymentCorrection.aggregate.mockResolvedValue({ _sum: { previousAmountPaisa: 139_900, correctedAmountPaisa: 100_000 } });
    expect((await getBillingTotals(tx, shopId, null)).paid).toBe(100_000);
    db.hybridBillingCycle.findFirst.mockResolvedValue({ endsAt: new Date(Date.now() - 60_000) });
    await expect(prepareHybridOrder(tx, shopId)).rejects.toMatchObject({ code: "SHOP_BILLING_INACTIVE" });
    expect(db.hybridBillingCycle.create).not.toHaveBeenCalled();
  });

  it("applies an upward correction toward a new cycle when the corrected funds cover the shortfall", async () => {
    const input = { ...correction, correctedAmountPaisa: 280_400 };
    mockStoredCorrection(input);
    db.hybridBillingPaymentCorrection.aggregate.mockResolvedValueOnce({ _sum: { previousAmountPaisa: null, correctedAmountPaisa: null } })
      .mockResolvedValueOnce({ _sum: { previousAmountPaisa: input.expectedAmountPaisa, correctedAmountPaisa: input.correctedAmountPaisa } });
    db.hybridBillingCycle.create.mockResolvedValue({ shopId });
    await correctHybridPayment(shopId, input, "admin-1");
    expect(db.hybridBillingCycle.create).toHaveBeenCalledOnce();
  });

  it("replays the same correction without a second write and rejects stale values", async () => {
    const stored = mockStoredCorrection(correction);
    db.hybridBillingPaymentCorrection.findUnique.mockResolvedValueOnce(stored).mockResolvedValueOnce(stored);
    await expect(correctHybridPayment(shopId, correction, "admin-1")).resolves.toEqual({ correction: stored, created: false });
    await expect(correctHybridPayment(shopId, { ...correction, reason: "Different reason" }, "admin-1")).rejects.toMatchObject({ statusCode: 409 });
    db.hybridBillingPaymentCorrection.aggregate.mockResolvedValue({ _sum: { previousAmountPaisa: 139_900, correctedAmountPaisa: 100_000 } });
    await expect(correctHybridPayment(shopId, correction, "admin-1")).rejects.toMatchObject({ code: "BILLING_PAYMENT_CHANGED" });
    expect(db.hybridBillingPaymentCorrection.create).not.toHaveBeenCalled();
    expect(db.authAuditLog.create).not.toHaveBeenCalled();
  });

  it("keeps prior payment history when a full reversal brings collected payments to zero", async () => {
    db.hybridBillingCycle.aggregate.mockResolvedValue({ _sum: { feePaisa: null } });
    db.hybridBillingPayment.findFirst.mockResolvedValue({ reference: correction.reference });
    db.hybridBillingPaymentCorrection.aggregate.mockResolvedValue({ _sum: { previousAmountPaisa: 139_900, correctedAmountPaisa: 0 } });
    await expect(getHybridBilling(shopId)).resolves.toMatchObject({
      paidPaisa: 0, status: "awaiting_payment", canStartTrial: false,
    });
  });
});
