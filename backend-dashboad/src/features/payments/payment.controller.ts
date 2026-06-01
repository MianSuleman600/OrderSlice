import type { Request, Response } from "express";
import { prisma } from "../../config/prisma.js";
import paymentService from "./payment.service.js";
import { PaymentRepository } from "./payment.repository.js";
import { AppError } from "../../utils/AppError.js";
import type { PaymentGatewayProvider } from "../../../generated/prisma/client.js";

const VALID_PROVIDERS: PaymentGatewayProvider[] = ["jazzcash", "easypaisa"];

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
  if (!transactionId) throw new AppError("Transaction ID required", 400);

  const result = await paymentService.confirmPayment(transactionId, providerData);
  res.status(200).json({ success: true, data: result });
}

export async function refundPayment(req: Request, res: Response) {
  const transactionId = req.params.transactionId as string;
  const { amount } = req.body;
  if (!transactionId) throw new AppError("Transaction ID required", 400);

  const result = await paymentService.refundPayment(transactionId, amount);
  res.status(200).json({ success: true, data: result });
}

export async function getTransaction(req: Request, res: Response) {
  const transactionId = req.params.transactionId as string;
  const transaction = await PaymentRepository.getTransaction(transactionId);
  if (!transaction) throw new AppError("Transaction not found", 404);
  res.status(200).json({ success: true, data: transaction });
}

export async function listTransactions(req: Request, res: Response) {
  const shopId = req.shopId;
  const status = req.query.status as string | undefined;
  const limit = req.query.limit as string | undefined;
  if (!shopId) throw new AppError("Missing shop context", 400);

  const transactions = await paymentService.getTransactionHistory(shopId, {
    status,
    limit: limit ? parseInt(limit) : undefined,
  });
  res.status(200).json({ success: true, data: transactions });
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
  const payouts = await paymentService.getPayoutHistory(shopId);
  res.status(200).json({ success: true, data: payouts });
}

export async function getPaymentSummary(req: Request, res: Response) {
  const shopId = req.shopId;
  if (!shopId) throw new AppError("Missing shop context", 400);

  const transactions = await PaymentRepository.listTransactions(shopId);
  const payouts = await PaymentRepository.listPayouts(shopId);

  const totalRevenue = transactions
    .filter((t) => t.status === "succeeded")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const totalRefunded = transactions
    .filter((t) => t.status === "refunded" || t.status === "partially_refunded")
    .reduce((sum, t) => sum + Number(t.refundedAmount ?? 0), 0);
  const totalPayouts = payouts
    .filter((p) => p.status === "completed")
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const pendingPayouts = payouts
    .filter((p) => p.status === "pending" || p.status === "processing")
    .reduce((sum, p) => sum + Number(p.amount), 0);

  res.status(200).json({
    success: true,
    data: {
      totalRevenue: Number(totalRevenue.toFixed(2)),
      totalRefunded: Number(totalRefunded.toFixed(2)),
      netRevenue: Number((totalRevenue - totalRefunded).toFixed(2)),
      totalPayouts: Number(totalPayouts.toFixed(2)),
      pendingPayouts: Number(pendingPayouts.toFixed(2)),
      availableBalance: Number((totalRevenue - totalRefunded - totalPayouts).toFixed(2)),
      transactionCount: transactions.length,
      payoutCount: payouts.length,
    },
  });
}

export async function getAllTransactionsAdmin(req: Request, res: Response) {
  const status = req.query.status as string | undefined;
  const limit = req.query.limit as string | undefined;
  const transactions = await paymentService.getAllTransactions({
    status: status as string,
    limit: limit ? parseInt(limit as string) : undefined,
  });
  res.status(200).json({ success: true, data: transactions });
}

export async function getAllPayoutsAdmin(req: Request, res: Response) {
  const status = req.query.status as string | undefined;
  const payouts = await PaymentRepository.listPayouts(undefined, { status: status as string });
  res.status(200).json({ success: true, data: payouts });
}

export async function processPayoutAdmin(req: Request, res: Response) {
  const payoutId = req.params.payoutId as string;
  if (!payoutId) throw new AppError("Payout ID required", 400);

  const result = await paymentService.processPayout(payoutId);
  res.status(200).json({ success: true, data: result });
}

// ── Dashboard Analytics ──────────────────────────────────────────────────

export async function getDashboardAnalytics(req: Request, res: Response) {
  const shopId = req.shopId;
  if (!shopId) throw new AppError("Missing shop context", 400);

  const days = Math.min(Math.max(parseInt(req.query.days as string) || 30, 1), 365);
  const since = new Date();
  since.setDate(since.getDate() - days);
  since.setHours(0, 0, 0, 0);

  const revenueAgg = await prisma.order.groupBy({
    by: ["createdAt"],
    where: {
      shopId,
      createdAt: { gte: since },
      status: { not: "cancelled" },
    },
    _sum: { totalAmount: true },
    _count: { id: true },
  });

  const dailyMap = new Map<string, { revenue: number; orders: number }>();
  for (let i = 0; i < days; i++) {
    const d = new Date(since);
    d.setDate(d.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, { revenue: 0, orders: 0 });
  }
  for (const row of revenueAgg) {
    const key = row.createdAt.toISOString().slice(0, 10);
    if (dailyMap.has(key)) {
      dailyMap.set(key, {
        revenue: Number(row._sum.totalAmount ?? 0),
        orders: row._count.id,
      });
    }
  }

  const revenueTrend = Array.from(dailyMap.entries()).map(([date, v]) => ({
    date,
    revenue: v.revenue,
    orders: v.orders,
  }));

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

  const ordersWithHour = await prisma.order.findMany({
    where: {
      shopId,
      createdAt: { gte: since },
      status: { not: "cancelled" },
    },
    select: { createdAt: true },
  });

  const DAYS_ABBR = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const hourCounts: number[] = new Array(7 * 24).fill(0);

  for (const row of ordersWithHour) {
    const dayIdx = row.createdAt.getDay();
    const hour = row.createdAt.getHours();
    if (dayIdx >= 0 && dayIdx <= 6 && hour >= 0 && hour <= 23) {
      const idx = dayIdx * 24 + hour;
      hourCounts[idx] = (hourCounts[idx] ?? 0) + 1;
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
