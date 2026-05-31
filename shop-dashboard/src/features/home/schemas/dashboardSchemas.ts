// A:\OrderSlice\project\shop-dashboard\src\features\home\schemas\dashboardSchemas.ts
import { z } from 'zod';

// RAW API RESPONSE (FastAPI format)
export const ApiResponseSchema = z.object({
  data: z.unknown(),
  success: z.boolean(),
  message: z.string().optional(),
});

// CORE DATA SCHEMAS
export const MetricsSchema = z.object({
  currentOrders: z.number().min(0),
  todayRevenue: z.number().min(0),
  performanceChange: z.number().min(-100).max(1000),
  todayOrders: z.number().min(0),
});

export const GraphPointSchema = z.object({
  date: z.string().datetime(),
  orders: z.number().min(0),
  revenue: z.number().min(0),
});

export const GraphSchema = z.object({
  dailyOrders: z.array(GraphPointSchema),
});

export const AlertSchema = z.object({
  id: z.string().uuid(),
  type: z.enum(['order', 'stock', 'payment']),
  message: z.string().max(200),
  severity: z.enum(['low', 'medium', 'high']),
  timestamp: z.string().datetime(),
});

export const AlertsSchema = z.object({
  alerts: z.array(AlertSchema),
});

// ✅ API-SPECIFIC SCHEMAS (Backend returns {data: {...}})
export const MetricsApiResponse = ApiResponseSchema.and(
  z.object({ data: MetricsSchema })
);
export const GraphApiResponse = ApiResponseSchema.and(
  z.object({ data: GraphSchema })
);
export const AlertsApiResponse = ApiResponseSchema.and(
  z.object({ data: AlertsSchema })
);


export const OrderStatusSchema = z.enum([
  'new',              // Just received (online/phone)
  'accepted',         // Confirmed by staff
  'preparing',        // In kitchen
  'ready',            // Prepared, waiting pickup/dispatch
  'dispatched',       // Out for delivery / with driver
  'delivered',        // Completed / handed over
  'completed',        // Alternative to delivered for dine-in/takeaway
  'cancelled',        // Customer/staff cancelled
  'rejected',         // Rejected (payment fail, invalid, etc.)
]);

export const OrderSchema = z.object({
  id: z.string().min(4),  // "#1248"
  customerName: z.string(),
  customerPhone: z.string().optional(),  // Important for pizza delivery
  orderType: z.enum(['delivery', 'takeaway', 'dine-in', 'online']),  // ← Pizza-specific
  date: z.string(),
  time: z.string(),
  amount: z.number().min(0),  // PKR
  paymentType: z.string(),    // "Cash on Delivery", "EasyPaisa", "JazzCash", "Card", "Online"
  status: OrderStatusSchema.default('new'),
  itemsSummary: z.string().optional(),  // e.g. "Large Margherita + Garlic Bread + Drink"
  deliveryAddress: z.string().optional(), // e.g. "F-11 Markaz, near McDonald's"
  estimatedTime: z.string().optional(), // e.g. "25-35 min"
  // ... other fields
});

export type Order = z.infer<typeof OrderSchema>;

// ✅ AUTO-GENERATED TYPES (TypeScript infers from Zod)
export type MetricsData = z.infer<typeof MetricsSchema>;
export type GraphData = z.infer<typeof GraphSchema>;
export type AlertsData = z.infer<typeof AlertsSchema>;
export type MetricsApiResponseType = z.infer<typeof MetricsApiResponse>;
