import { z } from 'zod';

export const notificationTypeSchema = z.enum(['order', 'inventory', 'system']);
export const notificationSeveritySchema = z.enum(['info', 'warning', 'critical']);

export const dashboardNotificationSchema = z.object({
  id: z.string(),
  shopId: z.string().min(1),
  type: notificationTypeSchema,
  severity: notificationSeveritySchema,
  title: z.string().min(1).max(120),
  message: z.string().min(1).max(400),
  entityId: z.string().optional(),
  entityType: z.string().optional(),
  createdAt: z.string(),
  readAt: z.string().optional(),
});

export const notificationsQuerySchema = z.object({
  shopId: z.string().min(1, 'shopId is required'),
  unreadOnly: z.coerce.boolean().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const markNotificationReadSchema = z.object({
  shopId: z.string().min(1, 'shopId is required'),
  notificationId: z.string().min(1).optional(),
  markAll: z.boolean().optional(),
});

export type DashboardNotification = z.infer<typeof dashboardNotificationSchema>;

