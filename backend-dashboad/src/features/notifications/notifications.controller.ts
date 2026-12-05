import type { Request, Response } from "express";
import { assertUnchangedImageUrl } from "../Upload/media.attach.js";
import { AppError } from "../../utils/AppError.js";
import { QuotaService } from "../../services/quota.service.js";
import NotificationsService from "./notifications.service.js";
import CustomerNotificationsService from "../../customer/notifications/notifications.service.js";
import { ShopDeviceTokensRepository } from "./shop-device-tokens.repository.js";
import {
  getNotificationsQuerySchema,
  markNotificationReadSchema,
  registerShopTokenSchema,
  unregisterShopTokenSchema,
  sendToCustomersSchema,
} from "./notifications.schema.js";

export const getUnreadCount = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);
  const count = await NotificationsService.getUnreadCount(req.shopId);
  res.status(200).json({ success: true, data: { count } });
};

export const getNotifications = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const query = getNotificationsQuerySchema.parse(req.query);
  const notifications = await NotificationsService.getNotifications(req.shopId, query);

  res.status(200).json({
    success: true,
    data: notifications,
  });
};

export const markNotificationRead = async (
  req: Request<{ notificationId: string }>,
  res: Response
) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed = markNotificationReadSchema.parse(req.params);
  await NotificationsService.markAsRead(req.shopId, parsed.notificationId);

  res.status(200).json({ success: true });
};

export const markAllNotificationsRead = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  await NotificationsService.markAllAsRead(req.shopId);
  res.status(200).json({ success: true });
};

export const registerShopToken = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);
  const { token, platform } = registerShopTokenSchema.parse(req.body);
  await ShopDeviceTokensRepository.upsert(req.shopId, token, platform);
  res.status(200).json({ success: true });
};

export const unregisterShopToken = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);
  const { token } = unregisterShopTokenSchema.parse(req.body);
  await ShopDeviceTokensRepository.delete(req.shopId, token);
  res.status(200).json({ success: true });
};

export const sendToCustomers = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  await QuotaService.assertFeatureEnabled(req.shopId, "pushNotifications");

  const { title, message, imageUrl, imageAssetId, deepLink } = sendToCustomersSchema.parse(req.body);
  assertUnchangedImageUrl(imageUrl);
  const result = await CustomerNotificationsService.sendToCustomersOfShop(
    req.shopId, title, message, imageAssetId, deepLink,
  );

  res.status(200).json({ success: true, data: result });
};
