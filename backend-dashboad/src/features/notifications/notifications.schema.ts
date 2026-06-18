import { z } from "zod";

export const registerShopTokenSchema = z.object({
  token:    z.string().min(10),
  platform: z.enum(["web", "android", "ios"]).default("web"),
});

export const unregisterShopTokenSchema = z.object({
  token: z.string().min(10),
});

export type RegisterShopTokenDTO    = z.infer<typeof registerShopTokenSchema>;
export type UnregisterShopTokenDTO  = z.infer<typeof unregisterShopTokenSchema>;

export const getNotificationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  unreadOnly: z.preprocess(
    (value) => (value === undefined ? undefined : value),
    z.coerce.boolean().optional()
  ),
  unreadFirst: z.preprocess(
    (value) => (value === undefined ? undefined : value),
    z.coerce.boolean().optional()
  ),
});

export const markNotificationReadSchema = z.object({
  notificationId: z.string().uuid(),
});

export const sendToCustomersSchema = z.object({
  title: z.string().min(1).max(200),
  message: z.string().min(1).max(2000),
  imageUrl: z.string().url("Invalid image URL").optional().or(z.literal("")),
  deepLink: z.string().optional(),
});

export type GetNotificationsQueryDTO = z.infer<typeof getNotificationsQuerySchema>;
export type MarkNotificationReadDTO = z.infer<typeof markNotificationReadSchema>;
export type SendToCustomersDTO = z.infer<typeof sendToCustomersSchema>;
