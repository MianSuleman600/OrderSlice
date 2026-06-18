import { z } from "zod";

const selectedModifierSchema = z.object({
  groupId:  z.string().uuid("groupId must be a valid UUID"),
  optionId: z.string().uuid("optionId must be a valid UUID"),
});

const dealSnapshotItemSchema = z.object({
  menuItemId:  z.string().uuid(),
  name:        z.string().max(200),
  quantity:    z.coerce.number().int().min(1).max(50),
  unitPrice:   z.coerce.number().min(0),
  variantName: z.string().max(100).optional(),
});

export const addItemSchema = z.object({
  shopId:            z.string().uuid("shopId must be a valid UUID"),
  menuItemId:        z.string().uuid("menuItemId must be a valid UUID"),
  variantId:         z.string().uuid("variantId must be a valid UUID").optional(),
  quantity:          z.coerce.number().int().min(1, "quantity must be at least 1").max(50, "quantity cannot exceed 50"),
  selectedModifiers: z.array(selectedModifierSchema).max(50).optional(),
  notes:             z.string().max(500).optional(),
  dealId:            z.string().uuid("dealId must be a valid UUID").optional(),
  dealSnapshot:      z.array(dealSnapshotItemSchema).max(20).optional(),
});

export const updateItemSchema = z.object({
  quantity: z.coerce.number().int().min(0, "quantity must be 0 or greater").max(50, "quantity cannot exceed 50"),
});

export const itemParamsSchema = z.object({
  itemId: z.string().uuid("itemId must be a valid UUID"),
});
