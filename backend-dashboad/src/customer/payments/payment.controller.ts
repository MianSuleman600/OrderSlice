import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { getCustomerId } from "../helpers.js";
import { initiatePaymentSchema } from "../orders/orders.schema.js";
import paymentService from "../../features/payments/payment.service.js";
import { prisma } from "../../config/prisma.js";

export async function confirmOrderPayment(req: Request, res: Response) {
  const transactionId = req.params.transactionId as string;
  const providerData = req.body;
  if (!transactionId) throw new AppError("Transaction ID required", 400);

  const result = await paymentService.confirmPayment(transactionId, providerData);
  res.status(200).json({ success: true, data: result });
}

export async function initiateOrderPayment(req: Request, res: Response) {
  const { orderId, provider, returnUrl } = initiatePaymentSchema.parse(req.body);
  const customerId = getCustomerId(req);

  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order) throw new AppError("Order not found", 404);
  if (order.customerId !== customerId) throw new AppError("Unauthorized", 403);

  const onlineGateways = ["jazzcash", "easypaisa"];
  if (!onlineGateways.includes(provider)) {
    throw new AppError("Invalid payment provider", 400);
  }

  const result = await paymentService.processOrderPayment({
    shopId: order.shopId,
    orderId: order.id,
    customerId,
    amount: Number(order.totalAmount),
    provider: provider as "jazzcash" | "easypaisa",
    returnUrl,
  });

  res.status(201).json({ success: true, data: result });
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
