// src/customer/orders/group.schema.ts

import { z } from "zod";

export const createGroupOrderSchema = z.object({
  groupOrderId: z.string().uuid().optional(),
});

export const completeGroupOrderSchema = z.object({
  groupOrderId: z.string().uuid(),
});
