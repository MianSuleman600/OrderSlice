import { z } from "zod";

const dealItemSnapshotSchema = z.object({
  menuItemId: z.string(),
  name: z.string(),
  quantity: z.number(),
  unitPrice: z.number(),
  variantName: z.string().optional(),
});

export const addItemSchema = z.object({
  shopId:     z.string().uuid("shopId must be a valid UUID"),
  menuItemId: z.string().uuid("menuItemId must be a valid UUID"),
  variantId:  z.string().uuid("variantId must be a valid UUID").optional(),
  name:       z.string().min(1, "name is required"),
  sizeName:   z.string().optional(),
  unitPrice:  z.coerce.number().positive("unitPrice must be positive"),
  quantity:   z.coerce.number().int().min(1, "quantity must be at least 1"),
  notes:      z.string().max(500).optional(),
  dealId:     z.string().uuid().optional(),
  dealSnapshot: z.array(dealItemSnapshotSchema).optional(),
});

export const updateItemSchema = z.object({
  quantity: z.coerce.number().int().min(0, "quantity must be 0 or greater"),
});

export const itemParamsSchema = z.object({
  itemId: z.string().uuid("itemId must be a valid UUID"),
});
