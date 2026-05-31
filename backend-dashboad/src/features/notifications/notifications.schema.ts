import { z } from "zod";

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
