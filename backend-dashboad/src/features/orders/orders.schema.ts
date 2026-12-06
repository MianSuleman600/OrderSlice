// src/features/orders/orders.schema.ts
import { z } from "zod";
import { OrderStatus, OrderType, PaymentType } from "./orders.enums.js";

/**
 * Internal order item — price is ALWAYS sourced from the DB (menu item / variant).
 * Never trust a price field from the client.
 */
const orderItemSchema = z.object({
  menuItemId: z.string().uuid(),
  variantId:  z.string().uuid().nullable().optional(),
  quantity:   z.number().int().min(1).max(999),
  notes:      z.string().max(500).trim().nullable().optional(),
});

export const createOrderSchema = z
  .object({
    /**
     * shopId is NEVER sourced from the request body.
     * The controller MUST inject it from req.shopId (set by requireShop middleware).
     * Pattern: { ...req.body, shopId: req.shopId } — body first, trusted value last.
     */
    shopId:      z.string().uuid(),
    customerId:  z.string().uuid().nullable().optional(),
    /** Required for delivery and online orders; must belong to the customerId. */
    addressId:   z.string().uuid().nullable().optional(),
    /** Required for dine-in orders. */
    tableNumber: z.string().max(20).trim().nullable().optional(),
    orderType:   z.nativeEnum(OrderType),
    paymentType: z.nativeEnum(PaymentType).nullable().optional(),
    notes:       z.string().max(1_000).trim().nullable().optional(),
    items: z
      .array(orderItemSchema)
      .min(1,  "Order must have at least one item")
      .max(50, "Order cannot exceed 50 line items"),
  })
  .superRefine((data, ctx) => {
    // ── delivery: requires address + customer ──────────────────────────────
    if (data.orderType === OrderType.delivery && !data.addressId) {
      ctx.addIssue({
        code:    z.ZodIssueCode.custom,
        path:    ["addressId"],
        message: "addressId is required for delivery orders",
      });
    }

    // ── dine_in: requires tableNumber ─────────────────────────────────────
    if (data.orderType === OrderType.dine_in && !data.tableNumber) {
      ctx.addIssue({
        code:    z.ZodIssueCode.custom,
        path:    ["tableNumber"],
        message: "tableNumber is required for dine-in orders",
      });
    }

    // ── online: requires both customer and delivery address ───────────────
    // Online orders are placed through a customer-facing app and always need
    // an account (for order history / notifications) and a delivery destination.
    if (data.orderType === OrderType.online) {
      if (!data.customerId) {
        ctx.addIssue({
          code:    z.ZodIssueCode.custom,
          path:    ["customerId"],
          message: "customerId is required for online orders",
        });
      }
      if (!data.addressId) {
        ctx.addIssue({
          code:    z.ZodIssueCode.custom,
          path:    ["addressId"],
          message: "addressId is required for online orders",
        });
      }
    }

    // ── addressId without customerId is always invalid ────────────────────
    if (data.addressId && !data.customerId) {
      ctx.addIssue({
        code:    z.ZodIssueCode.custom,
        path:    ["addressId"],
        message: "Cannot attach a delivery address without a customerId",
      });
    }
  });

export const updateOrderStatusSchema = z
  .object({
    status:          z.nativeEnum(OrderStatus),
    rejectionReason: z.string().trim().max(500).optional(),
    noShow: z.literal(true).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.noShow && data.status !== OrderStatus.cancelled) {
      ctx.addIssue({ code: "custom", path: ["noShow"], message: "A no-show must cancel the order" });
    }
    if (data.status === OrderStatus.rejected && !data.rejectionReason) {
      ctx.addIssue({
        code:    z.ZodIssueCode.custom,
        path:    ["rejectionReason"],
        message: "rejectionReason is required when rejecting an order",
      });
    }
  });

export const getOrdersQuerySchema = z
  .object({
    cursor:     z.string().uuid().optional(),
    limit:      z.coerce.number().int().min(1).max(200).default(50),
    status:     z.nativeEnum(OrderStatus).optional(),
    orderType:  z.nativeEnum(OrderType).optional(),
    /** Filter to orders placed by a specific customer (for customer order history). */
    customerId: z.string().uuid().optional(),
    sortBy:     z.enum(["createdAt", "updatedAt", "totalAmount"]).default("createdAt"),
    sortOrder:  z.enum(["asc", "desc"]).default("desc"),
    fromDate:   z.string().datetime({ offset: true }).optional(),
    toDate:     z.string().datetime({ offset: true }).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.fromDate && data.toDate && new Date(data.fromDate) > new Date(data.toDate)) {
      ctx.addIssue({
        code:    z.ZodIssueCode.custom,
        path:    ["toDate"],
        message: "toDate must be after fromDate",
      });
    }
  });

export type CreateOrderDTO       = z.infer<typeof createOrderSchema>;
export type UpdateOrderStatusDTO = z.infer<typeof updateOrderStatusSchema>;
export type GetOrdersQueryDTO    = z.infer<typeof getOrdersQuerySchema>;
export type OrderItemDTO         = z.infer<typeof orderItemSchema>;
