import type { Request, Response } from "express";
import { shopParamsSchema, updateAdminShopSettingsSchema, updateShopStatusSchema, shopsQuerySchema, bulkShopActionSchema, updateLoyaltyConfigSchema } from "./shops.schema.js";
import shopsService from "./shops.service.js";
import { auditLog, requestContext } from "../../core/auth/auth.audit.js";
import { AppError } from "../../utils/AppError.js";

export const listShops = async (req: Request, res: Response) => {
  const query = shopsQuerySchema.parse(req.query);
  const data = await shopsService.listShops(query);
  res.status(200).json({ success: true, data });
};

export const getShopById = async (req: Request, res: Response) => {
  const { shopId } = shopParamsSchema.parse(req.params);
  const data = await shopsService.getShopById(shopId);
  res.status(200).json({ success: true, data });
};

export const updateShopStatus = async (req: Request, res: Response) => {
  const { shopId } = shopParamsSchema.parse(req.params);
  const body = updateShopStatusSchema.parse(req.body);

  const data = await shopsService.updateShopStatus(shopId, body);

  auditLog("admin.shop.status_changed", {
    userId: req.user?.id,
    shopId,
    ...requestContext(req),
    metadata: { status: body.status },
  });

  res.status(200).json({ success: true, message: "Shop status updated", data });
};

export const updateAdminShopSettings = async (req: Request, res: Response) => {
  const { shopId } = shopParamsSchema.parse(req.params);
  const body = updateAdminShopSettingsSchema.parse(req.body);

  const data = await shopsService.updateShopOrderIntake(shopId, body);
  const context = requestContext(req);

  auditLog("admin.shop.order_intake.override", {
    userId: req.user?.id,
    shopId,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    metadata: {
      isAcceptingOrders: body.isAcceptingOrders,
    },
  });

  res.status(200).json({
    success: true,
    message: body.isAcceptingOrders
      ? "Shop order intake resumed"
      : "Shop order intake paused",
    data,
  });
};

export const getShopLoyaltyConfig = async (req: Request, res: Response) => {
  const { shopId } = shopParamsSchema.parse(req.params);
  const data = await shopsService.getLoyaltyConfig(shopId);
  res.status(200).json({ success: true, data });
};

export const updateShopLoyaltyConfig = async (req: Request, res: Response) => {
  const { shopId } = shopParamsSchema.parse(req.params);
  const body = updateLoyaltyConfigSchema.parse(req.body);

  const data = await shopsService.updateLoyaltyConfig(shopId, body);
  const context = requestContext(req);

  auditLog("admin.shop.loyalty_config.updated", {
    userId: req.user?.id,
    shopId,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    metadata: body,
  });

  res.status(200).json({ success: true, message: "Loyalty config updated", data });
};

export const bulkShopAction = async (req: Request, res: Response) => {
  if (!req.user?.id) throw new AppError("Missing authenticated user", 401);

  const body = bulkShopActionSchema.parse(req.body);
  const result = await shopsService.bulkShopAction(body);

  const context = requestContext(req);
  auditLog("admin.shop.bulk_action", {
    userId: req.user.id,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    metadata: { action: body.action, shopIds: body.shopIds, affectedCount: result.affectedCount },
  });

  res.status(200).json({
    success: true,
    message: `Bulk ${body.action} completed for ${result.affectedCount} shop(s)`,
    data: result,
  });
};