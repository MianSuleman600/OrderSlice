import { z } from "zod";

export const listCommentsQuerySchema = z.object({
  orderId: z.string().uuid().optional(),
});

export const createCommentSchema = z.object({
  orderId: z.string().uuid(),
  message: z.string().trim().min(1, "Message is required").max(1000),
});

export type ListCommentsQueryDTO = z.infer<typeof listCommentsQuerySchema>;
export type CreateCommentDTO = z.infer<typeof createCommentSchema>;
