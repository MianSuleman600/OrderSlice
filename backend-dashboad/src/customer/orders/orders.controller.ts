import type { Request, Response } from "express";
import orderService from "./orders.service.js";
import { getCustomerId } from "../helpers.js";
import { AppError } from "../../utils/AppError.js";
import { placeOrderSchema, getOrdersQuerySchema, orderParamsSchema, reorderSchema } from "./orders.schema.js";
import { reorder } from "./reorder.service.js";

export async function placeOrder(req: Request, res: Response) {
  const { orderType, addressId, paymentType, tableNumber, notes, returnUrl, idempotencyKey, checkoutUserId, customerMobile, checkoutPhone, redeemPoints } = placeOrderSchema.parse(req.body);
  if (checkoutUserId && checkoutUserId !== req.user!.id) {
    throw new AppError("This checkout belongs to a different account", 409, "CHECKOUT_ACCOUNT_MISMATCH");
  }

  const result = await orderService.placeOrder(getCustomerId(req), {
    actorUserId: req.user!.id,
    orderType,
    ...(addressId       != null && { addressId }),
    ...(paymentType     != null && { paymentType }),
    ...(tableNumber     != null && { tableNumber }),
    ...(notes           != null && { notes }),
    ...(returnUrl       != null && { returnUrl }),
    ...(idempotencyKey  != null && { idempotencyKey }),
    ...(customerMobile  != null && { customerMobile }),
    ...(checkoutPhone   != null && { checkoutPhone }),
    ...(redeemPoints    != null && { redeemPoints }),
  });

  res.status(201).json({ success: true, data: { order: result.order, payment: result.payment } });
}

export async function getOrders(req: Request, res: Response) {
  const { limit, offset } = getOrdersQuerySchema.parse(req.query);

  const result = await orderService.getOrders(getCustomerId(req), limit, offset);
  res.json({ success: true, data: result });
}

export async function getOrderById(req: Request, res: Response) {
  const { orderId } = orderParamsSchema.parse(req.params);
  const order = await orderService.getOrderById(getCustomerId(req), orderId);
  res.json({ success: true, data: { order } });
}

export async function reorderOrder(req: Request, res: Response) {
  const { orderId } = orderParamsSchema.parse(req.params);
  const result = await reorder(getCustomerId(req), orderId, reorderSchema.parse(req.body));
  res.json({ success: true, data: result });
}

export async function cancelOrder(req: Request, res: Response) {
  const { orderId } = orderParamsSchema.parse(req.params);
  const order = await orderService.cancelOrder(getCustomerId(req), orderId, req.user!.id);
  res.json({ success: true, data: { order } });
}

export async function confirmDelivery(req: Request, res: Response) {
  const { orderId } = orderParamsSchema.parse(req.params);
  const order = await orderService.confirmDelivery(getCustomerId(req), orderId, req.user!.id);
  res.json({ success: true, data: { order } });
}
