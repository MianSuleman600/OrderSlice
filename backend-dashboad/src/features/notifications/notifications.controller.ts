import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { QuotaService } from "../../services/quota.service.js";
import NotificationsService from "./notifications.service.js";
import CustomerNotificationsService from "../../customer/notifications/notifications.service.js";
import {
  getNotificationsQuerySchema,
  markNotificationReadSchema,
  sendToCustomersSchema,
} from "./notifications.schema.js";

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

export const sendToCustomers = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  await QuotaService.assertFeatureEnabled(req.shopId, "pushNotifications");

  const { title, message, imageUrl, deepLink } = sendToCustomersSchema.parse(req.body);
  const result = await CustomerNotificationsService.sendToCustomersOfShop(
    req.shopId, title, message, imageUrl, deepLink,
  );

  res.status(200).json({ success: true, data: result });
};
