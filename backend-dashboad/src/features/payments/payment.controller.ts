import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import paymentService from "./payment.service.js";
import { PaymentRepository } from "./payment.repository.js";
import { AppError } from "../../utils/AppError.js";
import { auditLog, requestContext } from "../../core/auth/auth.audit.js";
import { encrypt, safeDecrypt } from "./encryption.service.js";
import type { PaymentGatewayProvider } from "../../../generated/prisma/client.js";

const VALID_PROVIDERS: PaymentGatewayProvider[] = ["jazzcash", "easypaisa"];

/**
 * Business timezone for analytics bucketing. Defaults to Pakistan (Asia/Karachi).
 * Validated against an IANA-style pattern as defence-in-depth (it is also bound
 * as a query parameter, never string-interpolated into SQL).
 */
const ANALYTICS_TIMEZONE = (() => {
  const tz = process.env.APP_TIMEZONE?.trim();
  return tz && /^[A-Za-z_]+\/[A-Za-z0-9_+\-/]+$/.test(tz) ? tz : "Asia/Karachi";
})();

function parseProvider(provider: string): PaymentGatewayProvider {
  if (!VALID_PROVIDERS.includes(provider as PaymentGatewayProvider)) {
    throw new AppError(`Invalid provider: "${provider}". Valid: ${VALID_PROVIDERS.join(", ")}`, 400);
  }
  return provider as PaymentGatewayProvider;
}

export async function createOrderPayment(req: Request, res: Response) {
  const { orderId, amount, provider, returnUrl, customerEmail, customerMobile, customerName } = req.body;
  const shopId = req.shopId;
  if (!shopId) throw new AppError("Missing shop context", 400);
  if (!orderId || !amount || !provider || !returnUrl) {
    throw new AppError("Missing required fields: orderId, amount, provider, returnUrl", 400);
  }

  const result = await paymentService.processOrderPayment({
    shopId,
    orderId,
    customerId: req.user?.id,
    amount,
    provider: parseProvider(provider),
    returnUrl,
    customerEmail,
    customerMobile,
    customerName,
  });

  res.status(201).json({ success: true, data: result });
}

export async function confirmPayment(req: Request, res: Response) {
  const transactionId = req.params.transactionId as string;
  const providerData = req.body;
  const shopId = req.shopId;
  if (!shopId) throw new AppError("Missing shop context", 400);
  if (!transactionId) throw new AppError("Transaction ID required", 400);

  const result = await paymentService.confirmPayment(transactionId, providerData, { shopId });
  res.status(200).json({ success: true, data: result });
}

export async function refundPayment(req: Request, res: Response) {
  const transactionId = req.params.transactionId as string;
  const { amount, reason } = req.body;
  const shopId = req.shopId;
  if (!shopId) throw new AppError("Missing shop context", 400);
  if (!transactionId) throw new AppError("Transaction ID required", 400);

  const result = await paymentService.refundPayment(transactionId, amount, shopId, reason);
  res.status(200).json({ success: true, data: result });
}

const refundUpdateSchema = z.object({
  status: z.enum(["processing", "succeeded", "failed"]),
  gatewayRefId: z.string().trim().min(1).max(200).optional(),
  notes: z.string().trim().max(1000).optional(),
});

/** Record the result of manual processing in the payment provider's portal. */
export async function updateRefundStatus(req: Request, res: Response) {
  const refundId = z.uuid().parse(req.params.refundId);
  const { status, gatewayRefId, notes } = refundUpdateSchema.parse(req.body);
  const refund = await prisma.refund.findUnique({ where: { id: refundId } });
  if (!refund) throw new AppError("Refund not found", 404);
  if (refund.status === status) return res.status(200).json({ success: true, data: refund });
  if (refund.status === "succeeded" || refund.status === "failed") {
    throw new AppError("This refund already has a final outcome", 409, "REFUND_FINALIZED");
  }

  const updated = await prisma.refund.updateMany({
    where: { id: refundId, status: refund.status },
    data: {
      status,
      ...(gatewayRefId !== undefined && { gatewayRefId }),
      ...(notes !== undefined && { notes }),
      ...(status !== "processing" && { processedAt: new Date() }),
    },
  });
  if (!updated.count) throw new AppError("The refund changed. Refresh and try again.", 409);
  auditLog("admin.refund.status_changed", {
    userId: req.user?.id,
    shopId: refund.shopId,
    ...requestContext(req),
    metadata: { refundId, from: refund.status, to: status },
  });
  return res.status(200).json({ success: true, data: await prisma.refund.findUnique({ where: { id: refundId } }) });
}

const refundQuerySchema = z.object({
  shopId: z.uuid().optional(),
  status: z.enum(["requested", "processing", "succeeded", "failed"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export async function listRefunds(req: Request, res: Response) {
  const { shopId, status, limit, offset } = refundQuerySchema.parse(req.query);
  const where = { ...(shopId && { shopId }), ...(status && { status }) };
  const [refunds, total] = await Promise.all([
    prisma.refund.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: limit,
      skip: offset,
      include: { shop: { select: { profile: { select: { shopName: true } } } } },
    }),
    prisma.refund.count({ where }),
  ]);

  res.status(200).json({ success: true, data: refunds, meta: { total, limit, offset } });
}

export async function getTransaction(req: Request, res: Response) {
  const transactionId = req.params.transactionId as string;
  const shopId = req.shopId;
  if (!shopId) throw new AppError("Missing shop context", 400);
  const transaction = await PaymentRepository.getTransaction(transactionId);
  // 404 (not 403) on cross-tenant access so we don't leak existence.
  if (!transaction || transaction.shopId !== shopId) {
    throw new AppError("Transaction not found", 404);
  }
  res.status(200).json({ success: true, data: transaction });
}

export async function listTransactions(req: Request, res: Response) {
  const shopId = req.shopId;
  if (!shopId) throw new AppError("Missing shop context", 400);
  const status   = req.query.status   as string | undefined;
  const provider = req.query.provider as string | undefined;
  const limit    = Math.min(Math.max(parseInt(req.query.limit  as string) || 20, 1), 100);
  const offset   = Math.max(parseInt(req.query.offset as string) || 0, 0);

  const { items, total } = await paymentService.getTransactionHistory(shopId, { status, provider, limit, offset });
  res.status(200).json({ success: true, data: items, meta: { total, limit, offset } });
}

export async function saveGatewayConfig(req: Request, res: Response) {
  const shopId = req.shopId;
  if (!shopId) throw new AppError("Missing shop context", 400);
  const { provider, apiKey, secretKey, merchantId, isTestMode, webhookSecret } = req.body;
  if (!provider || typeof provider !== "string") throw new AppError("Provider is required", 400);

  if (!merchantId) {
    throw new AppError("Merchant ID is required", 400);
  }

  const result = await paymentService.saveGatewayConfig(shopId, parseProvider(provider as string), {
    apiKey,
    secretKey,
    merchantId,
    isTestMode,
    webhookSecret,
  });
  res.status(200).json({ success: true, data: result });
}

export async function getGatewayConfig(req: Request, res: Response) {
  const shopId = req.shopId;
  if (!shopId) throw new AppError("Missing shop context", 400);
  const provider = req.params.provider as string | undefined;
  if (!provider) throw new AppError("Provider param is required", 400);

  const config = await paymentService.getDecryptedGatewayConfig(shopId, parseProvider(provider));
  res.status(200).json({ success: true, data: config });
}

export async function deleteGatewayConfig(req: Request, res: Response) {
  const shopId = req.shopId;
  if (!shopId) throw new AppError("Missing shop context", 400);
  const provider = req.params.provider as string | undefined;
  if (!provider) throw new AppError("Provider param is required", 400);

  await paymentService.disconnectGateway(shopId, parseProvider(provider));
  res.status(200).json({ success: true, message: `Gateway "${provider}" disconnected successfully` });
}

export async function listGatewayConfigs(req: Request, res: Response) {
  const shopId = req.shopId;
  if (!shopId) throw new AppError("Missing shop context", 400);

  const configs = await PaymentRepository.listGatewayConfigs(shopId);
  const sanitized = configs.map((c) => ({
    id: c.id,
    provider: c.provider,
    isActive: c.isActive,
    isTestMode: c.isTestMode,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  }));
  res.status(200).json({ success: true, data: sanitized });
}

export async function getGatewayAvailability(req: Request, res: Response) {
  const shopId = req.shopId;
  if (!shopId) throw new AppError("Missing shop context", 400);

  const availability = await paymentService.getGatewayAvailability(shopId);
  res.status(200).json({ success: true, data: availability });
}

export async function requestPayout(req: Request, res: Response) {
  const shopId = req.shopId;
  if (!shopId) throw new AppError("Missing shop context", 400);
  const { amount, bankAccountName, bankName, bankAccountNumber, bankCode, notes } = req.body;
  if (!amount || !bankAccountName || !bankName || !bankAccountNumber) {
    throw new AppError("Missing required payout fields", 400);
  }

  const payout = await paymentService.requestPayout(shopId, {
    amount,
    bankAccountName,
    bankName,
    bankAccountNumber,
    bankCode,
    notes,
  });
  res.status(201).json({ success: true, data: payout });
}

export async function listPayouts(req: Request, res: Response) {
  const shopId = req.shopId;
  const limit  = Math.min(Math.max(parseInt(req.query.limit  as string) || 20, 1), 100);
  const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
  const result = await paymentService.getPayoutHistory(shopId, { limit, offset });
  res.status(200).json({ success: true, data: result.items, meta: { total: result.total, limit, offset } });
}

export async function getPaymentSummary(req: Request, res: Response) {
  const shopId = req.shopId;
  if (!shopId) throw new AppError("Missing shop context", 400);

  const [transactions, payouts, paidOrders] = await Promise.all([
    PaymentRepository.listTransactions(shopId).then((r) => r.items),
    PaymentRepository.listPayouts(shopId).then((r) => r.items),
    // Only online paid orders — COD commission is not collected
    prisma.order.findMany({
      where: { shopId, paymentStatus: "paid" },
      select: { platformFee: true },
    }),
  ]);

  const totalRevenue = transactions
    .filter((t) => t.status === "succeeded")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const totalRefunded = transactions
    .filter((t) => t.status === "refunded" || t.status === "partially_refunded")
    .reduce((sum, t) => sum + Number(t.refundedAmount ?? 0), 0);
  const totalPlatformCommission = paidOrders.reduce((sum, o) => sum + Number(o.platformFee), 0);
  const totalPayouts = payouts
    .filter((p) => p.status === "completed")
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const pendingPayouts = payouts
    .filter((p) => p.status === "pending" || p.status === "processing")
    .reduce((sum, p) => sum + Number(p.amount), 0);

  const netRevenue = totalRevenue - totalRefunded - totalPlatformCommission;

  res.status(200).json({
    success: true,
    data: {
      totalRevenue:          Number(totalRevenue.toFixed(2)),
      totalRefunded:         Number(totalRefunded.toFixed(2)),
      platformCommission:    Number(totalPlatformCommission.toFixed(2)),
      netRevenue:            Number(netRevenue.toFixed(2)),
      totalPayouts:          Number(totalPayouts.toFixed(2)),
      pendingPayouts:        Number(pendingPayouts.toFixed(2)),
      availableBalance:      Number((netRevenue - totalPayouts - pendingPayouts).toFixed(2)),
      transactionCount:      transactions.length,
      payoutCount:           payouts.length,
    },
  });
}

export async function getAllTransactionsAdmin(req: Request, res: Response) {
  const status = req.query.status as string | undefined;
  const limit  = Math.min(Math.max(parseInt(req.query.limit  as string) || 20, 1), 200);
  const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
  const { items, total } = await paymentService.getAllTransactions({ status: status as string, limit, offset });
  res.status(200).json({ success: true, data: items, meta: { total, limit, offset } });
}

export async function getAllPayoutsAdmin(req: Request, res: Response) {
  const status = req.query.status as string | undefined;
  const limit  = Math.min(Math.max(parseInt(req.query.limit  as string) || 50, 1), 200);
  const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
  const result = await PaymentRepository.listPayouts(undefined, { status: status as string, limit, offset });
  res.status(200).json({ success: true, data: result.items, meta: { total: result.total, limit, offset } });
}

export async function processPayoutAdmin(req: Request, res: Response) {
  const payoutId = req.params.payoutId as string;
  if (!payoutId) throw new AppError("Payout ID required", 400);

  const result = await paymentService.processPayout(payoutId);

  auditLog("admin.payout.processed", {
    userId: req.user?.id,
    ...requestContext(req),
    metadata: { payoutId, shopId: result?.shopId, amount: result?.amount != null ? Number(result.amount) : undefined },
  });

  res.status(200).json({ success: true, data: result });
}

/**
 * Approve a payout with optional amount override.
 * Body: { processorRef: string, approvedAmount?: number, notes?: string }
 *
 * processorRef = bank transfer TXN ID the admin did manually.
 * approvedAmount = if admin wants to pay less than requested (e.g. deduction).
 */
export async function approvePayoutAdmin(req: Request, res: Response) {
  const payoutId = req.params.payoutId as string;
  if (!payoutId) throw new AppError("Payout ID required", 400);

  const { processorRef, approvedAmount, notes } = req.body;
  if (!processorRef || typeof processorRef !== "string" || processorRef.trim() === "") {
    throw new AppError("processorRef (bank transfer reference) is required", 400);
  }
  if (approvedAmount !== undefined && (typeof approvedAmount !== "number" || approvedAmount <= 0)) {
    throw new AppError("approvedAmount must be a positive number", 400);
  }

  const result = await paymentService.approvePayout(payoutId, {
    processorRef: processorRef.trim(),
    approvedAmount,
    notes,
  });

  auditLog("admin.payout.approved", {
    userId: req.user?.id,
    ...requestContext(req),
    metadata: {
      payoutId,
      shopId: result?.shopId,
      approvedAmount: approvedAmount ?? Number(result?.amount),
      processorRef,
      amountOverridden: approvedAmount !== undefined,
    },
  });

  res.status(200).json({ success: true, data: result });
}

/** Reject a payout — shop can re-request after fixing the issue. */
export async function rejectPayoutAdmin(req: Request, res: Response) {
  const payoutId = req.params.payoutId as string;
  if (!payoutId) throw new AppError("Payout ID required", 400);

  const { reason } = req.body;
  if (!reason || typeof reason !== "string" || reason.trim() === "") {
    throw new AppError("Rejection reason is required", 400);
  }

  const result = await paymentService.rejectPayout(payoutId, reason.trim());

  auditLog("admin.payout.rejected", {
    userId: req.user?.id,
    ...requestContext(req),
    metadata: { payoutId, shopId: result?.shopId, reason },
  });

  res.status(200).json({ success: true, data: result });
}

/**
 * Batch approve multiple pending payouts.
 * Body: { payoutIds: string[], processorRefPrefix: string }
 *
 * Useful when 50+ shops all request on the same day — admin does one bulk
 * bank run and approves all at once. Each gets its own processorRef suffix.
 */
export async function batchApprovePayoutsAdmin(req: Request, res: Response) {
  const { payoutIds, processorRefPrefix } = req.body;

  if (!Array.isArray(payoutIds) || payoutIds.length === 0) {
    throw new AppError("payoutIds must be a non-empty array", 400);
  }
  if (payoutIds.length > 100) {
    throw new AppError("Cannot batch-approve more than 100 payouts at once", 400);
  }
  if (!processorRefPrefix || typeof processorRefPrefix !== "string") {
    throw new AppError("processorRefPrefix is required (e.g. BATCH-20260613)", 400);
  }

  const result = await paymentService.batchApprovePayout(payoutIds, processorRefPrefix.trim());

  auditLog("admin.payout.batch_approved", {
    userId: req.user?.id,
    ...requestContext(req),
    metadata: {
      requested: payoutIds.length,
      succeeded: result.succeeded.length,
      failed: result.failed.length,
      processorRefPrefix,
    },
  });

  res.status(200).json({ success: true, data: result });
}

/**
 * Admin payout dashboard — all payout requests with shop context.
 * Query params: status (pending|processing|completed|failed|cancelled), limit, offset
 */
export async function getPayoutDashboardAdmin(req: Request, res: Response) {
  const status = req.query.status as string | undefined;
  const limit  = Math.min(Math.max(parseInt(req.query.limit  as string) || 50, 1), 200);
  const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);

  const data = await paymentService.getAdminPayoutDashboard({ status, limit, offset });
  res.status(200).json({ success: true, data });
}

/**
 * GET /admin/payments/platform-settings
 * Returns platform-level gateway settings for the admin UI.
 * Secret keys are never returned in plaintext — only boolean "configured" flags.
 * Merchant IDs are safe to surface (they appear in cleartext API requests anyway).
 */
export async function getPlatformSettingsAdmin(req: Request, res: Response) {
  const settings = await PaymentRepository.getPlatformSettings();
  res.status(200).json({
    success: true,
    data: settings ? {
      id: settings.id,
      jazzcashMerchantId: safeDecrypt(settings.jazzcashMerchantId),
      hasJazzcashSecretKey: Boolean(settings.jazzcashSecretKey),
      jazzcashApiUrl: settings.jazzcashApiUrl,
      easypaisaMerchantId: safeDecrypt(settings.easypaisaMerchantId),
      hasEasypaisaSecretKey: Boolean(settings.easypaisaSecretKey),
      easypaisaApiUrl: settings.easypaisaApiUrl,
      globalCommissionPct: (settings as any).globalCommissionPct ?? 2.2,
      payoutThreshold: Number(settings.payoutThreshold),
      payoutSchedule: settings.payoutSchedule,
      isLive: settings.isLive,
    } : null,
  });
}

/**
 * PUT /admin/payments/platform-settings
 * Saves platform-level gateway credentials. Credentials are encrypted before storage.
 * Omitting a secret field leaves the existing encrypted value untouched.
 */
export async function savePlatformSettingsAdmin(req: Request, res: Response) {
  const {
    jazzcashMerchantId, jazzcashSecretKey, jazzcashApiUrl,
    easypaisaMerchantId, easypaisaSecretKey, easypaisaApiUrl,
    globalCommissionPct, payoutThreshold, payoutSchedule, isLive,
  } = req.body;

  if (globalCommissionPct !== undefined) {
    const pct = Number(globalCommissionPct);
    if (Number.isNaN(pct) || pct < 0 || pct > 50) {
      throw new AppError("globalCommissionPct must be between 0 and 50", 400);
    }
  }
  if (payoutThreshold !== undefined && Number(payoutThreshold) < 0) {
    throw new AppError("payoutThreshold must be non-negative", 400);
  }

  const update: Record<string, unknown> = { updatedBy: req.user?.id };
  if (jazzcashMerchantId !== undefined) update.jazzcashMerchantId = jazzcashMerchantId ? encrypt(jazzcashMerchantId) : null;
  if (jazzcashSecretKey  !== undefined) update.jazzcashSecretKey  = jazzcashSecretKey  ? encrypt(jazzcashSecretKey)  : null;
  if (jazzcashApiUrl     !== undefined) update.jazzcashApiUrl     = jazzcashApiUrl || null;
  if (easypaisaMerchantId !== undefined) update.easypaisaMerchantId = easypaisaMerchantId ? encrypt(easypaisaMerchantId) : null;
  if (easypaisaSecretKey  !== undefined) update.easypaisaSecretKey  = easypaisaSecretKey  ? encrypt(easypaisaSecretKey)  : null;
  if (easypaisaApiUrl     !== undefined) update.easypaisaApiUrl     = easypaisaApiUrl || null;
  if (globalCommissionPct !== undefined) update.globalCommissionPct = Number(globalCommissionPct);
  if (payoutThreshold     !== undefined) update.payoutThreshold     = Number(payoutThreshold);
  if (payoutSchedule      !== undefined) update.payoutSchedule      = payoutSchedule;
  if (isLive              !== undefined) update.isLive              = Boolean(isLive);

  const result = await PaymentRepository.upsertPlatformSettings(update);

  auditLog("admin.platform_settings.updated", {
    userId: req.user?.id,
    ...requestContext(req),
    metadata: { fields: Object.keys(update).filter((k) => k !== "updatedBy") },
  });

  res.status(200).json({ success: true, data: { id: result.id, isLive: result.isLive } });
}

/**
 * Revenue breakdown by payment type for the shop owner.
 * Returns per-type totals so the owner can see COD vs JazzCash vs EasyPaisa revenue.
 * COD revenue comes from Order table (paymentType=cash, delivered).
 * Online revenue comes from PaymentTransaction table (provider=jazzcash|easypaisa, succeeded).
 */
export async function getRevenueBreakdown(req: Request, res: Response) {
  const shopId = req.shopId;
  if (!shopId) throw new AppError("Missing shop context", 400);

  const [codOrders, jcTransactions, epTransactions] = await Promise.all([
    // COD: delivered cash orders
    prisma.order.aggregate({
      where: { shopId, paymentType: "cash", status: "delivered" },
      _sum: { totalAmount: true },
      _count: { id: true },
    }),
    // JazzCash: succeeded transactions
    prisma.paymentTransaction.aggregate({
      where: { shopId, provider: "jazzcash", status: "succeeded" },
      _sum: { amount: true },
      _count: { id: true },
    }),
    // EasyPaisa: succeeded transactions
    prisma.paymentTransaction.aggregate({
      where: { shopId, provider: "easypaisa", status: "succeeded" },
      _sum: { amount: true },
      _count: { id: true },
    }),
  ]);

  res.status(200).json({
    success: true,
    data: {
      cod:       { revenue: Number(codOrders._sum.totalAmount ?? 0),    count: codOrders._count.id },
      jazzcash:  { revenue: Number(jcTransactions._sum.amount  ?? 0),   count: jcTransactions._count.id },
      easypaisa: { revenue: Number(epTransactions._sum.amount  ?? 0),   count: epTransactions._count.id },
    },
  });
}

// ── Dashboard Analytics ──────────────────────────────────────────────────

export async function getDashboardAnalytics(req: Request, res: Response) {
  const shopId = req.shopId;
  if (!shopId) throw new AppError("Missing shop context", 400);

  const days = Math.min(Math.max(parseInt(req.query.days as string) || 30, 1), 365);
  const since = new Date();
  since.setDate(since.getDate() - days);
  since.setHours(0, 0, 0, 0);

  // All day/hour bucketing is done in the shop's business timezone so the trend,
  // heatmap and summary always reconcile. createdAt is stored as a naive UTC
  // timestamp, so we re-interpret it as UTC then convert to the business zone.
  const tz = ANALYTICS_TIMEZONE;

  // ── Daily revenue + order count (aggregated in SQL, in business tz) ──────
  const dailyRows = await prisma.$queryRaw<
    Array<{ day: string; revenue: number; orders: bigint }>
  >`
    SELECT to_char(date_trunc('day', "createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${tz}), 'YYYY-MM-DD') AS day,
           COALESCE(SUM("totalAmount"), 0)::float8 AS revenue,
           COUNT(*) AS orders
    FROM "Order"
    WHERE "shopId" = ${shopId}
      AND "createdAt" >= ${since}
      AND "status" <> 'cancelled'
    GROUP BY day
    ORDER BY day ASC
  `;

  const dailyMap = new Map<string, { revenue: number; orders: number }>();
  for (const row of dailyRows) {
    dailyMap.set(row.day, { revenue: Number(row.revenue), orders: Number(row.orders) });
  }

  // Fill missing days with zeros so the chart has a continuous x-axis.
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const revenueTrend: Array<{ date: string; revenue: number; orders: number }> = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(since);
    d.setDate(d.getDate() + i);
    const key = fmt.format(d); // YYYY-MM-DD in business tz
    const v = dailyMap.get(key) ?? { revenue: 0, orders: 0 };
    revenueTrend.push({ date: key, revenue: v.revenue, orders: v.orders });
  }

  const topItemsRaw = await prisma.orderItem.groupBy({
    by: ["name"],
    where: {
      order: { shopId, createdAt: { gte: since }, status: { not: "cancelled" } },
    },
    _sum: { quantity: true, subtotal: true },
    orderBy: { _sum: { quantity: "desc" } },
    take: 10,
  });

  const topItems = topItemsRaw.map((item) => ({
    name: item.name,
    quantity: item._sum.quantity ?? 0,
    revenue: Number(item._sum.subtotal ?? 0),
  }));

  // ── Peak hours heatmap (day-of-week × hour, aggregated in SQL, business tz) ──
  const hourRows = await prisma.$queryRaw<
    Array<{ dow: number; hour: number; count: bigint }>
  >`
    SELECT EXTRACT(DOW  FROM "createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${tz})::int AS dow,
           EXTRACT(HOUR FROM "createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${tz})::int AS hour,
           COUNT(*) AS count
    FROM "Order"
    WHERE "shopId" = ${shopId}
      AND "createdAt" >= ${since}
      AND "status" <> 'cancelled'
    GROUP BY dow, hour
  `;

  const DAYS_ABBR = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const hourCounts: number[] = new Array(7 * 24).fill(0);
  for (const row of hourRows) {
    const dayIdx = Number(row.dow);
    const hour = Number(row.hour);
    if (dayIdx >= 0 && dayIdx <= 6 && hour >= 0 && hour <= 23) {
      hourCounts[dayIdx * 24 + hour] = Number(row.count);
    }
  }

  const peakHours: Array<{ day: string; hour: number; count: number }> = [];
  for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
    for (let hour = 0; hour < 24; hour++) {
      peakHours.push({ day: DAYS_ABBR[dayIdx]!, hour, count: hourCounts[dayIdx * 24 + hour] ?? 0 });
    }
  }

  const totalOrders = revenueTrend.reduce((s, d) => s + d.orders, 0);
  const totalRevenue = revenueTrend.reduce((s, d) => s + d.revenue, 0);
  const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  res.status(200).json({
    success: true,
    data: {
      summary: {
        totalOrders,
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        avgOrderValue: Math.round(avgOrderValue * 100) / 100,
      },
      revenueTrend,
      topItems,
      peakHours,
    },
  });
}
