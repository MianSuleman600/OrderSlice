import { z } from "zod";

export const updateCommissionSchema = z.object({
  amount: z.number().min(0).max(100000),
});

export type UpdateCommissionDTO = z.infer<typeof updateCommissionSchema>;
