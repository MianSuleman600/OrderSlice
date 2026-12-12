// src/customer/notifications/notifications.schema.ts

import { z } from "zod";

export const registerTokenSchema = z.object({
  token: z.string().min(1, "Token is required"),
  platform: z.enum(["web", "android", "ios"]).default("web"),
});

export const unregisterTokenSchema = z.object({
  token: z.string().min(1, "Token is required"),
});

export const listNotificationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  offset: z.coerce.number().int().min(0).default(0),
  unread: z.enum(["true", "false"]).transform(value => value === "true").optional(),
});

export const markNotificationReadParamsSchema = z.object({
  id: z.string().uuid(),
});

export const updatePreferencesSchema = z
  .object({
    notifyOrderUpdates: z.boolean().optional(),
    notifyPromotions: z.boolean().optional(),
  })
  .refine((d) => d.notifyOrderUpdates !== undefined || d.notifyPromotions !== undefined, {
    message: "At least one preference must be provided",
  });

export type UpdatePreferencesDTO = z.infer<typeof updatePreferencesSchema>;

export type RegisterTokenDTO = z.infer<typeof registerTokenSchema>;
export type ListNotificationsQueryDTO = z.infer<typeof listNotificationsQuerySchema>;
