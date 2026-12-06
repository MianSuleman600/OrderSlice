import { z } from "zod";
import { deliveryZoneIdSchema } from "../zones/deliveryZones.js";

export const createAddressSchema = z.object({
  label:        z.string().min(1).max(100).default("Home"),
  addressLine1: z.string().min(1, "addressLine1 is required"),
  addressLine2: z.string().max(255).optional(),
  city:         z.string().min(1, "city is required"),
  latitude:     z.coerce.number().min(-90).max(90).nullable().optional(),
  longitude:    z.coerce.number().min(-180).max(180).nullable().optional(),
  isDefault:    z.boolean().optional(),
  zoneId: deliveryZoneIdSchema.nullable().optional(),
  landmark: z.string().trim().max(255).nullable().optional(),
  recipientName: z.string().trim().max(120).nullable().optional(),
  recipientPhone: z.string().trim().max(30).nullable().optional(),
  isForSomeoneElse: z.boolean().optional(),
});

export const updateAddressSchema = createAddressSchema.partial();

export const addressParamsSchema = z.object({
  addressId: z.string().uuid("addressId must be a valid UUID"),
});
