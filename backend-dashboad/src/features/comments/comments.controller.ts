import type { Request, Response } from "express";
import { CommentsService } from "./comments.service.js";
import { listCommentsQuerySchema, createCommentSchema } from "./comments.schema.js";

export const listComments = async (req: Request, res: Response): Promise<Response> => {
  const { orderId } = listCommentsQuerySchema.parse(req.query);
  const comments = await CommentsService.listComments(req.shopId!, orderId);
  return res.json({ success: true, data: comments });
};

export const getCommentsHistory = async (req: Request, res: Response): Promise<Response> => {
  const comments = await CommentsService.getHistory(req.shopId!);
  return res.json({ success: true, data: comments });
};

export const createComment = async (req: Request, res: Response): Promise<Response> => {
  const data = createCommentSchema.parse(req.body);

  // Prefer the operator's display name for the comment author label.
  const authorName =
    req.user?.fullName?.trim() ||
    req.user?.email?.trim() ||
    null;

  const comment = await CommentsService.createComment(req.shopId!, data, authorName);
  return res.status(201).json({ success: true, data: comment });
};
