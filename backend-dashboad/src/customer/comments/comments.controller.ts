import type { Request, Response } from "express";
import { CommentsService } from "../../features/comments/comments.service.js";
import { createCustomerCommentSchema } from "./comments.schema.js";
import { getCustomerId } from "../helpers.js";
import { orderParamsSchema } from "../orders/orders.schema.js";
import { AppError } from "../../utils/AppError.js";
import { prisma } from "../../config/prisma.js";

export const listOrderComments = async (req: Request, res: Response): Promise<Response> => {
  const { orderId } = orderParamsSchema.parse(req.params);
  const customerId = getCustomerId(req);

  const order = await prisma.order.findUnique({
    where: { id: orderId, customerId },
    select: { shopId: true },
  });

  if (!order) throw new AppError("Order not found", 404);

  const comments = await CommentsService.listComments(order.shopId, orderId);
  return res.json({ success: true, data: comments });
};

export const createCustomerComment = async (req: Request, res: Response): Promise<Response> => {
  const { orderId } = orderParamsSchema.parse(req.params);
  const { message } = createCustomerCommentSchema.parse(req.body);
  const customerId = getCustomerId(req);

  const order = await prisma.order.findUnique({
    where: { id: orderId, customerId },
    select: { shopId: true },
  });

  if (!order) throw new AppError("Order not found", 404);

  const authorName = req.user?.fullName?.trim() || req.user?.email?.trim() || null;

  const comment = await CommentsService.createCustomerComment(
    order.shopId,
    orderId,
    customerId,
    message,
    authorName,
  );

  return res.status(201).json({ success: true, data: comment });
};
