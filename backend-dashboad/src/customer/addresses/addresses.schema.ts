import { z } from "zod";

export const createAddressSchema = z.object({
  label:        z.string().min(1).max(100).default("Home"),
  addressLine1: z.string().min(1, "addressLine1 is required"),
  addressLine2: z.string().max(255).optional(),
  city:         z.string().min(1, "city is required"),
  latitude:     z.coerce.number().min(-90).max(90).optional(),
  longitude:    z.coerce.number().min(-180).max(180).optional(),
  isDefault:    z.boolean().optional(),
});

export const updateAddressSchema = createAddressSchema.partial();

export const addressParamsSchema = z.object({
  addressId: z.string().uuid("addressId must be a valid UUID"),
});
