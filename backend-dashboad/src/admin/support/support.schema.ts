import { z } from "zod";

export const supportTicketParamsSchema = z.object({
  ticketId: z.string().uuid("Invalid ticket ID"),
});

export const updateSupportTicketSchema = z.object({
  status: z.enum(["submitted", "in-review", "resolved"]),
});

export type UpdateSupportTicketDTO = z.infer<typeof updateSupportTicketSchema>;
