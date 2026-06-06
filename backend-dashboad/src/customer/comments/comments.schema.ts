import { z } from "zod";

export const createCustomerCommentSchema = z.object({
  message: z.string().trim().min(1, "Message is required").max(1000),
});

export type CreateCustomerCommentDTO = z.infer<typeof createCustomerCommentSchema>;
