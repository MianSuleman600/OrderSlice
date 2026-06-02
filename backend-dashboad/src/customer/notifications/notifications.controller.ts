// src/customer/notifications/notifications.controller.ts

import type { Request, Response } from "express";
import { getCustomerId } from "../helpers.js";
import notificationsService from "./notifications.service.js";
import {
  registerTokenSchema,
  unregisterTokenSchema,
  listNotificationsQuerySchema,
  markNotificationReadParamsSchema,
  updatePreferencesSchema,
} from "./notifications.schema.js";

export async function getNotifications(req: Request, res: Response) {
  const query = listNotificationsQuerySchema.parse(req.query);
  const result = await notificationsService.getNotifications(getCustomerId(req), query);
  res.json({ success: true, data: result });
}

export async function getUnreadCount(req: Request, res: Response) {
  const count = await notificationsService.getUnreadCount(getCustomerId(req));
  res.json({ success: true, data: { count } });
}

export async function markNotificationRead(req: Request, res: Response) {
  const { id } = markNotificationReadParamsSchema.parse(req.params);
  await notificationsService.markAsRead(getCustomerId(req), id);
  res.json({ success: true });
}

export async function markAllNotificationsRead(req: Request, res: Response) {
  await notificationsService.markAllAsRead(getCustomerId(req));
  res.json({ success: true });
}

export async function registerToken(req: Request, res: Response) {
  const { token, platform } = registerTokenSchema.parse(req.body);
  const result = await notificationsService.registerToken(getCustomerId(req), token, platform);
  res.status(201).json({ success: true, data: result });
}

export async function unregisterToken(req: Request, res: Response) {
  const { token } = unregisterTokenSchema.parse(req.body);
  const result = await notificationsService.unregisterToken(getCustomerId(req), token);
  res.json({ success: true, data: result });
}

export async function getPreferences(req: Request, res: Response) {
  const prefs = await notificationsService.getPreferences(getCustomerId(req));
  res.json({ success: true, data: prefs });
}

export async function updatePreferences(req: Request, res: Response) {
  const data = updatePreferencesSchema.parse(req.body);
  const prefs = await notificationsService.updatePreferences(getCustomerId(req), data);
  res.json({ success: true, data: prefs });
}
