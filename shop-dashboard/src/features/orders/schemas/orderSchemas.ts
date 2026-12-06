import { z } from 'zod';

export const OrderStatusSchema = z.enum([
  'new',
  'accepted',
  'preparing',
  'ready',
  'dispatched',
  'delivered',
  'cancelled',
]);

export const OrderTypeSchema = z.enum(['delivery', 'takeaway', 'dine-in', 'online']);
export const PaymentStatusSchema = z.enum(['paid', 'unpaid', 'refunded']);

export const OrderItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  quantity: z.number(),
  price: z.number(),
  variation: z.string().optional(),
  menuItemId: z.string().optional(),
  variantKey: z.string().optional(),
  image: z.string().optional(),
  notes: z.string().optional(),
});

export const OrderSchema = z.object({
  id: z.string(),
  shopId: z.string().optional(),
  customerName: z.string(),
  customerPhone: z.string().optional(),
  recipientPhone: z.string().optional(),
  needsShopConfirmation: z.boolean().optional(),
  isCustomerNoShow: z.boolean().optional(),
  customerEmail: z.string().email().optional(),
  deliveryAddress: z.string().optional(),
  tableNumber: z.string().optional(),
  status: OrderStatusSchema,
  orderType: OrderTypeSchema,
  items: z.array(OrderItemSchema),
  subtotal: z.number(),
  tax: z.number().default(0),
  deliveryFee: z.number().default(0),
  discount: z.number().default(0),
  amount: z.number(),
  paymentType: z.string(),
  paymentStatus: PaymentStatusSchema,
  date: z.string(),
  time: z.string(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
  notes: z.string().optional(),
});

export type Order = z.infer<typeof OrderSchema>;
export type OrderStatus = z.infer<typeof OrderStatusSchema>;
