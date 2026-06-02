import { z } from 'zod';

export const ApiResponseSchema = z.object({
  data: z.unknown(),
  success: z.boolean(),
  message: z.string().optional(),
});

export const MetricsSchema = z.object({
  totalIncome: z.number(),
  dailyIncome: z.number(),
  totalLeads: z.number(),
  activeShops: z.number(),
  activeOperationalShops: z.number(),
  pausedOrderIntakeShops: z.number(),
});

export const GraphPointSchema = z.object({
  date: z.string(),
  income: z.number(),
});

export const GraphSchema = z.array(GraphPointSchema);

export const AlertSchema = z.object({
  id: z.string(),
  shopId: z.string(),
  shopName: z.string(),
  type: z.enum(['stuck_order', 'low_stock', 'orders_paused']),
  severity: z.enum(['medium', 'high']),
  status: z.enum(['open', 'acknowledged', 'resolved']),
  title: z.string(),
  message: z.string(),
  href: z.string(),
  sourceRefId: z.string().nullable(),
  sourceRefType: z.string().nullable(),
  firstTriggeredAt: z.string(),
  lastTriggeredAt: z.string(),
  acknowledgedAt: z.string().nullable(),
  resolvedAt: z.string().nullable(),
});

export const AlertsSchema = z.object({
  alerts: z.array(AlertSchema),
});

export const MetricsApiResponse = ApiResponseSchema.and(
  z.object({ data: MetricsSchema })
);
export const GraphApiResponse = ApiResponseSchema.and(
  z.object({ data: GraphSchema })
);
export const AlertsApiResponse = ApiResponseSchema.and(
  z.object({ data: AlertsSchema })
);

export type MetricsData = z.infer<typeof MetricsSchema>;
export type GraphData = z.infer<typeof GraphSchema>;
export type AlertsData = z.infer<typeof AlertsSchema>;
