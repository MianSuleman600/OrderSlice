import type { Request, Response } from "express";
import { adminNotificationsQuerySchema, adminBroadcastSchema } from "./notifications.schema.js";
import notificationsService from "./notifications.service.js";

export const listNotifications = async (req: Request, res: Response) => {
  const query = adminNotificationsQuerySchema.parse(req.query);
  const data = await notificationsService.listNotifications(query);
  res.status(200).json({ success: true, data });
};

export const broadcastNotification = async (req: Request, res: Response) => {
  const data = adminBroadcastSchema.parse(req.body);
  const result = await notificationsService.broadcast(data);
  res.status(200).json({ success: true, data: result });
};
