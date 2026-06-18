import { z } from "zod";

export const adminNotificationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(12),
  unreadOnly: z.coerce.boolean().optional().default(false),
});

export const adminBroadcastSchema = z.object({
  target: z.enum(["customers", "owners", "all"]),
  title: z.string().min(1).max(200),
  message: z.string().min(1).max(2000),
  imageUrl: z.string().url("Invalid image URL").optional().or(z.literal("")),
  deepLink: z.string().optional(),
});

export const adminMarkNotificationReadSchema = z.object({
  notificationId: z.string().uuid(),
});

export type AdminNotificationsQueryDTO = z.infer<typeof adminNotificationsQuerySchema>;
export type AdminBroadcastDTO = z.infer<typeof adminBroadcastSchema>;
export type AdminMarkNotificationReadDTO = z.infer<typeof adminMarkNotificationReadSchema>;
