import { Router } from "express";
import { buildPaymentReceipt } from "./billing-receipt.service.js";
import { z } from "zod";
import { auditLog, requestContext } from "../../core/auth/auth.audit.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { enableHybridBilling, getHybridBilling, recordHybridCashRefund, recordHybridPayment, resumeHybridBilling, startHybridTrial, stopHybridBilling } from "./billing.service.js";
import { cancelScheduledHybridPricing, getHybridPricingSchedule, publishHybridPricing } from "./hybrid-pricing.service.js";
import { buildHybridStatementCsv, getHybridStatement } from "./billing-finance.service.js";
import { listHybridRenewals, renewalFilters } from "./billing-renewals.service.js";
import { correctHybridPayment, getHybridPaymentForCorrection } from "./billing-payment-correction.service.js";

export const adminHybridBillingRouter = Router();
export const ownerHybridBillingRouter = Router();
const reference = z.string().trim().min(1).max(100).transform(value => value.toLowerCase());
const correctionAmount = z.number().int().min(0).max(100_000_000);
const correctionInput = z.object({
  requestId: z.uuid().transform(value => value.toLowerCase()),
  reference,
  expectedAmountPaisa: correctionAmount,
  correctedAmountPaisa: correctionAmount,
  reason: z.string().trim().min(1).max(500),
});
const pricingInput = z.object({
  monthlyFeePaisa: z.number().int().positive().max(100_000_000),
  orderFeePaisa: z.number().int().nonnegative().max(100_000_000),
  trialMonths: z.number().int().min(0).max(3),
  effectiveAt: z.iso.datetime().transform(value => new Date(value)).optional(),
});

const renewalQuery = z.object({
  filter: z.enum(renewalFilters).default("all"),
  search: z.string().trim().max(100).default(""),
  page: z.coerce.number().int().min(1).max(Number.MAX_SAFE_INTEGER).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

adminHybridBillingRouter.get("/subscriptions/hybrid-renewals", asyncHandler(async (req, res) => {
  res.json({ success: true, data: await listHybridRenewals(renewalQuery.parse(req.query)) });
}));

adminHybridBillingRouter.get("/hybrid-pricing", asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await getHybridPricingSchedule() });
}));

adminHybridBillingRouter.post("/hybrid-pricing", asyncHandler(async (req, res) => {
  const data = await publishHybridPricing(pricingInput.parse(req.body), req.user!.id);
  auditLog("admin.billing.pricing_published", { ...requestContext(req), userId: req.user!.id,
    metadata: { ...data, effectiveAt: data.effectiveAt.toISOString(), createdAt: data.createdAt.toISOString() } });
  res.status(201).json({ success: true, data });
}));

adminHybridBillingRouter.delete("/hybrid-pricing/scheduled", asyncHandler(async (req, res) => {
  const effectiveAt = z.iso.datetime().parse(req.query.effectiveAt);
  await cancelScheduledHybridPricing(new Date(effectiveAt));
  auditLog("admin.billing.pricing_cancelled", { ...requestContext(req), userId: req.user!.id, metadata: { effectiveAt } });
  res.json({ success: true });
}));

adminHybridBillingRouter.get("/hybrid-billing/:shopId", asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getHybridBilling(z.uuid().parse(req.params.shopId)) });
}));

adminHybridBillingRouter.get("/hybrid-billing/:shopId/statement", asyncHandler(async (req, res) => {
  const includeReason = req.user?.adminAccess === "platform" || req.user?.adminAccess === "finance";
  res.json({ success: true, data: await getHybridStatement(z.uuid().parse(req.params.shopId), 50, includeReason) });
}));

adminHybridBillingRouter.get("/hybrid-billing/:shopId/payment-corrections", asyncHandler(async (req, res) => {
  const shopId = z.uuid().parse(req.params.shopId);
  res.json({ success: true, data: await getHybridPaymentForCorrection(shopId, reference.parse(req.query.reference)) });
}));

adminHybridBillingRouter.post("/hybrid-billing/:shopId/payment-corrections", asyncHandler(async (req, res) => {
  const shopId = z.uuid().parse(req.params.shopId);
  const { correction, created } = await correctHybridPayment(shopId, correctionInput.parse(req.body), req.user!.id, requestContext(req));
  res.status(created ? 201 : 200).json({ success: true, data: correction });
}));

adminHybridBillingRouter.post("/hybrid-billing/:shopId", asyncHandler(async (req, res) => {
  const shopId = z.uuid().parse(req.params.shopId);
  const { freeTrial } = z.object({ freeTrial: z.boolean() }).parse(req.body);
  const data = await enableHybridBilling(shopId, freeTrial);
  auditLog("admin.billing.enabled", { userId: req.user?.id, shopId, ...requestContext(req), metadata: { freeTrial } });
  res.status(201).json({ success: true, data });
}));

adminHybridBillingRouter.post("/hybrid-billing/:shopId/trial", asyncHandler(async (req, res) => {
  const shopId = z.uuid().parse(req.params.shopId);
  const data = await startHybridTrial(shopId);
  auditLog("admin.billing.trial_started", { userId: req.user?.id, shopId, ...requestContext(req) });
  res.json({ success: true, data });
}));

adminHybridBillingRouter.post("/hybrid-billing/:shopId/payments", asyncHandler(async (req, res) => {
  const shopId = z.uuid().parse(req.params.shopId);
  const input = z.object({ reference, amountPaisa: z.number().int().positive().max(100_000_000) }).parse(req.body);
  const { payment: data, created } = await recordHybridPayment(shopId, input, req.user!.id);
  if (created) auditLog("admin.billing.payment_recorded", { userId: req.user?.id, shopId, ...requestContext(req), metadata: { amountPaisa: input.amountPaisa } });
  res.json({ success: true, data });
}));

adminHybridBillingRouter.post("/hybrid-billing/:shopId/cash-refund", asyncHandler(async (req, res) => {
  const shopId = z.uuid().parse(req.params.shopId);
  const input = z.object({ orderId: z.uuid(), reference }).parse(req.body);
  const recorded = await recordHybridCashRefund(shopId, input.orderId, input.reference);
  if (recorded) auditLog("admin.billing.cash_refund_recorded", { userId: req.user?.id, shopId, ...requestContext(req), metadata: { orderId: input.orderId } });
  res.json({ success: true });
}));

adminHybridBillingRouter.post("/hybrid-billing/:shopId/stop", asyncHandler(async (req, res) => {
  const shopId = z.uuid().parse(req.params.shopId);
  const data = await stopHybridBilling(shopId);
  auditLog("admin.billing.stopped", { userId: req.user?.id, shopId, ...requestContext(req) });
  res.json({ success: true, data });
}));

adminHybridBillingRouter.post("/hybrid-billing/:shopId/resume", asyncHandler(async (req, res) => {
  const shopId = z.uuid().parse(req.params.shopId);
  const data = await resumeHybridBilling(shopId);
  auditLog("admin.billing.resumed", { userId: req.user?.id, shopId, ...requestContext(req) });
  res.json({ success: true, data });
}));

ownerHybridBillingRouter.get("/owner/billing", asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getHybridBilling(req.shopId!) });
}));

ownerHybridBillingRouter.get("/owner/billing/statement", asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getHybridStatement(req.shopId!, 50) });
}));

ownerHybridBillingRouter.get("/owner/billing/receipt", asyncHandler(async (req, res) => {
  const csv = await buildPaymentReceipt(z.uuid().parse(req.shopId), reference.parse(req.query.reference));
  res.set("Cache-Control", "private, no-store").attachment("orderslice-payment-receipt.csv").type("text/csv").send(csv);
}));

ownerHybridBillingRouter.get("/owner/billing/statement/download", asyncHandler(async (req, res) => {
  res.attachment("hybrid-billing-statement.csv").type("text/csv").send(await buildHybridStatementCsv(req.shopId!));
}));
