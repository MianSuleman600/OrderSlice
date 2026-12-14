import { z } from "zod";

export const supportListSchema = z.object({
  page: z.coerce.number().int().min(1).max(20_000_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const supportTicketParamsSchema = z.object({
  ticketId: z.string().uuid("Invalid ticket ID"),
});

export const updateSupportTicketSchema = z.object({
  status: z.enum(["open", "in_progress", "resolved", "closed"]),
});

export type UpdateSupportTicketDTO = z.infer<typeof updateSupportTicketSchema>;
