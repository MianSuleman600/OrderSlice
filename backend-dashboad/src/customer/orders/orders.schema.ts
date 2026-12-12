import { z } from "zod";
import { normalizePakistaniMobile } from "../addresses/deliveryAddress.js";

const OrderType = z.enum(["delivery", "takeaway", "dine_in", "online"]);
const PaymentType = z.enum(["cash", "online", "jazzcash", "easypaisa"]);

export const placeOrderSchema = z
  .object({
    orderType:       OrderType,
    addressId:       z.string().uuid("addressId must be a valid UUID").optional(),
    paymentType:     PaymentType.optional(),
    tableNumber:     z.string().max(50).optional(),
    notes:           z.string().max(1000).optional(),
    returnUrl:       z.string().url().optional(),
    idempotencyKey:  z.string().uuid().optional(),
    checkoutUserId:  z.string().uuid().optional(),
    customerMobile:  z.string().max(20).optional(),
    checkoutPhone:   z
      .string()
      .trim()
      .max(30)
      .refine((value) => value === "" || normalizePakistaniMobile(value) !== null, {
        message: "Enter a mobile number in 03XXXXXXXXX format",
      })
      .optional(),
    // Loyalty points the customer wants to redeem at checkout (optional). The
    // backend caps the actual points used to what the order total can absorb.
    redeemPoints:    z.number().int().positive().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.orderType === "delivery" && !data.addressId) {
      ctx.addIssue({
        code: "custom",
        path: ["addressId"],
        message: "addressId is required for delivery orders",
      });
    }
    if (data.orderType === "dine_in" && !data.tableNumber) {
      ctx.addIssue({
        code:    z.ZodIssueCode.custom,
        path:    ["tableNumber"],
        message: "tableNumber is required for dine-in orders",
      });
    }
  });

export const initiatePaymentSchema = z.object({
  orderId:  z.string().uuid(),
  provider: z.enum(["jazzcash", "easypaisa"]),
  returnUrl: z.string().url(),
  customerMobile: z.string().max(20).optional(),
});

export const getOrdersQuerySchema = z.object({
  limit:  z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const orderParamsSchema = z.object({
  orderId: z.string().uuid("orderId must be a valid UUID"),
});

export const reorderSchema = z.discriminatedUnion("fulfillment", [
  z.object({ fulfillment: z.literal("delivery"), addressId: z.uuid() }),
  z.object({ fulfillment: z.literal("takeaway") }),
]);
