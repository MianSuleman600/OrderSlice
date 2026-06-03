import { z } from "zod";

export const supportTicketParamsSchema = z.object({
  ticketId: z.string().uuid("Invalid ticket ID"),
});

export const updateSupportTicketSchema = z.object({
  status: z.enum(["open", "in_progress", "resolved", "closed"]),
});

export type UpdateSupportTicketDTO = z.infer<typeof updateSupportTicketSchema>;
