import { z } from "zod";

export const createSupportTicketSchema = z.object({
  subject: z.string().min(1, "Subject is required").max(200).trim(),
  description: z.string().min(1, "Description is required").max(2000).trim(),
  category: z.enum(["order_issue", "payment_issue", "technical", "account", "other"]).default("other"),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  relatedOrderId: z.string().uuid("Invalid order ID").optional(),
});

export const supportTicketParamsSchema = z.object({
  ticketId: z.string().uuid("Invalid ticket ID"),
});

export const updateSupportTicketSchema = z.object({
  status: z.enum(["open", "in_progress", "resolved", "closed"]),
});

export const listSupportTicketsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(["open", "in_progress", "resolved", "closed"]).optional(),
});

export type CreateSupportTicketDTO = z.infer<typeof createSupportTicketSchema>;
export type UpdateSupportTicketDTO = z.infer<typeof updateSupportTicketSchema>;
export type ListSupportTicketsQueryDTO = z.infer<typeof listSupportTicketsQuerySchema>;
