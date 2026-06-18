import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import ShopService from "./shop.service.js";
import { updateOrderIntakeSchema, updateShopProfileSchema, updateTaxDeliverySchema } from "./shop.schema.js";
import { auditLog, requestContext } from "../../core/auth/auth.audit.js";
import { getActivityLog } from "./activity.service.js";

export const getShopProfile = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const profile = await ShopService.getProfile(req.shopId);
  res.status(200).json({ success: true, profile });
};

export const updateShopProfile = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed = updateShopProfileSchema.parse(req.body);
  const profile = await ShopService.updateProfile(req.shopId, parsed);

  res.status(200).json({ success: true, profile });
};

export const updateOrderIntake = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed = updateOrderIntakeSchema.parse(req.body);
  const profile = await ShopService.updateOrderIntake(req.shopId, parsed);
  const context = requestContext(req);

  auditLog("shop.order_intake.updated", {
    userId: req.user?.id,
    shopId: req.shopId,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    metadata: {
      isAcceptingOrders: parsed.isAcceptingOrders,
    },
  });

  res.status(200).json({
    success: true,
    message: parsed.isAcceptingOrders
      ? "Shop is now accepting online orders"
      : "Online orders paused",
    profile,
  });
};

export const getTaxDeliverySettings = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const settings = await ShopService.getTaxDeliverySettings(req.shopId);
  res.status(200).json({ success: true, settings });
};

export const updateTaxDeliverySettings = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed = updateTaxDeliverySchema.parse(req.body);
  const settings = await ShopService.updateTaxDeliverySettings(req.shopId, parsed);

  res.status(200).json({ success: true, settings });
};

export const getShopActivityLog = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const limit = Math.min(parseInt(String(req.query.limit ?? "30"), 10) || 30, 100);
  const events = await getActivityLog(req.shopId, limit);

  res.status(200).json({ success: true, data: events });
};
