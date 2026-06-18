import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { getCustomerId } from "../helpers.js";
import { initiatePaymentSchema } from "../orders/orders.schema.js";
import paymentService from "../../features/payments/payment.service.js";
import { resolveCredentials } from "../../features/payments/gateway.adapter.js";
import { prisma } from "../../config/prisma.js";
import type { PaymentGatewayProvider } from "../../../generated/prisma/client.js";

export async function confirmOrderPayment(req: Request, res: Response) {
  const transactionId = req.params.transactionId as string;
  const providerData = req.body;
  if (!transactionId) throw new AppError("Transaction ID required", 400);

  // Scope to the authenticated customer so one customer cannot confirm another's payment.
  const customerId = getCustomerId(req);
  const result = await paymentService.confirmPayment(transactionId, providerData, { customerId });
  res.status(200).json({ success: true, data: result });
}

export async function initiateOrderPayment(req: Request, res: Response) {
  const { orderId, provider, returnUrl, customerMobile: bodyMobile } = initiatePaymentSchema.parse(req.body);
  const customerId = getCustomerId(req);

  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order) throw new AppError("Order not found", 404);
  if (order.customerId !== customerId) throw new AppError("Unauthorized", 403);

  const onlineGateways: PaymentGatewayProvider[] = ["jazzcash", "easypaisa"];
  if (!onlineGateways.includes(provider as PaymentGatewayProvider)) {
    throw new AppError("Invalid payment provider", 400);
  }

  const providerTyped = provider as PaymentGatewayProvider;

  const isConfigured = await resolveCredentials(order.shopId, providerTyped)
    .then(() => true)
    .catch(() => false);

  if (!isConfigured) {
    throw new AppError(
      `"${provider}" is not available for this shop. Please choose a different payment method.`,
      400,
      "GATEWAY_NOT_CONFIGURED",
    );
  }

  // Look up customer phone + email from their profile (body mobile overrides)
  const customerRecord = await prisma.customer.findUnique({
    where: { id: customerId },
    include: { profile: { include: { user: { select: { email: true } } } } },
  });

  const result = await paymentService.processOrderPayment({
    shopId: order.shopId,
    orderId: order.id,
    customerId,
    amount: Number(order.totalAmount),
    provider: providerTyped,
    returnUrl,
    customerMobile: bodyMobile ?? customerRecord?.profile?.phone ?? undefined,
    customerEmail: customerRecord?.profile?.user?.email ?? undefined,
  });

  res.status(201).json({ success: true, data: result });
}

/**
 * Lightweight poll endpoint for EasyPaisa (and JazzCash) hosted-checkout.
 * Called every 3 seconds by the frontend result page until status != "pending".
 * Returns only the minimum fields to keep response small.
 */
export async function pollPaymentStatus(req: Request, res: Response) {
  const transactionId = req.params.transactionId as string;
  const customerId = getCustomerId(req);

  const transaction = await prisma.paymentTransaction.findUnique({
    where: { id: transactionId },
    select: { id: true, status: true, orderId: true, customerId: true },
  });

  if (!transaction) throw new AppError("Transaction not found", 404);
  if (transaction.customerId && transaction.customerId !== customerId) {
    throw new AppError("Unauthorized", 403);
  }

  // Also fetch order paymentStatus for the frontend to sync UI immediately.
  const order = transaction.orderId
    ? await prisma.order.findUnique({
        where: { id: transaction.orderId },
        select: { paymentStatus: true },
      })
    : null;

  res.status(200).json({
    success: true,
    data: {
      transactionId: transaction.id,
      status: transaction.status,           // pending | succeeded | failed
      paymentStatus: order?.paymentStatus,  // unpaid | paid | failed
      orderId: transaction.orderId,
      settled: transaction.status === "succeeded",
    },
  });
}

export async function getOrderPaymentStatus(req: Request, res: Response) {
  const orderId = req.params.orderId as string;
  const customerId = getCustomerId(req);

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new AppError("Order not found", 404);
  if (order.customerId !== customerId) throw new AppError("Unauthorized", 403);

  const transactions = await prisma.paymentTransaction.findMany({
    where: { orderId: orderId as string },
    orderBy: { createdAt: "desc" },
  });

  const activeTransaction = transactions[0] ?? null;

  res.status(200).json({
    success: true,
    data: {
      orderId: order.id,
      paymentType: order.paymentType,
      totalAmount: Number(order.totalAmount),
      status: activeTransaction?.status ?? "no_payment",
      transaction: activeTransaction
        ? {
            id: activeTransaction.id,
            provider: activeTransaction.provider,
            transactionId: activeTransaction.transactionId,
            status: activeTransaction.status,
            amount: Number(activeTransaction.amount),
            errorMessage: activeTransaction.errorMessage,
            processedAt: activeTransaction.processedAt,
          }
        : null,
    },
  });
}
