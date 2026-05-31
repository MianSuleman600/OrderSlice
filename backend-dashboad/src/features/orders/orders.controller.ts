// src/features/orders/orders.controller.ts
import type { Request, Response } from "express";
import OrdersService from "./orders.service.js";
import {
  createOrderSchema,
  getOrdersQuerySchema,
  updateOrderStatusSchema,
} from "./orders.schema.js";
import { AppError } from "../../utils/AppError.js";

export const createOrder = async (req: Request, res: Response) => {
  if (!req.shopId)   throw new AppError("Missing shop context", 400);
  if (!req.user?.id) throw new AppError("Missing authenticated user", 401);

  /**
   * SECURITY: spread req.body FIRST, then override shopId with the trusted
   * middleware value. Prevents a malicious body from injecting a different
   * shopId and creating orders against another tenant.
   */
  const parsed = createOrderSchema.parse({ ...req.body, shopId: req.shopId });

  /**
   * actorUserId is threaded through to inventory reservation movements so
   * InventoryMovement.createdById is always a valid User FK.
   * The actor is always the authenticated operator (never "system").
   */
  const order = await OrdersService.createOrder(parsed, req.user.id);

  res.status(201).json({ success: true, message: "Order created", data: order });
};

export const getOrderById = async (
  req: Request<{ orderId: string }>,
  res: Response,
) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const order = await OrdersService.getOrderById(req.shopId, req.params.orderId);
  res.status(200).json({ success: true, data: order });
};

export const getOrders = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed = getOrdersQuerySchema.parse(req.query);
  const result = await OrdersService.getOrders(req.shopId, parsed);
  res.status(200).json({ success: true, data: result });
};

export const updateOrderStatus = async (
  req: Request<{ orderId: string }>,
  res: Response,
) => {
  if (!req.shopId)   throw new AppError("Missing shop context", 400);
  if (!req.user?.id) throw new AppError("Missing authenticated user", 401);

  const parsed = updateOrderStatusSchema.parse(req.body);

  /**
   * performedBy: prefer fullName, fall back to email, then userId.
   * Always provides a meaningful audit trail — never undefined.
   */
  const performedBy =
    req.user.fullName?.trim() ||
    req.user.email?.trim()    ||
    req.user.id;

  const updated = await OrdersService.updateOrderStatus(
    req.shopId,
    req.params.orderId,
    parsed,
    req.user.id,
    performedBy,
  );

  res.status(200).json({
    success: true,
    message: `Order status updated to "${updated.status}"`,
    data:    updated,
  });
};