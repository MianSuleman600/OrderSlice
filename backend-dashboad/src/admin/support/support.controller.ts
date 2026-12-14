import type { Request, Response } from "express";
import { supportListSchema, supportTicketParamsSchema, updateSupportTicketSchema } from "./support.schema.js";
import supportService from "./support.service.js";

export const listTickets = async (req: Request, res: Response) => {
  const { page, limit } = supportListSchema.parse(req.query);
  const data = await supportService.listTickets(page, limit);
  res.status(200).json({ success: true, data });
};

export const updateTicket = async (req: Request, res: Response) => {
  const { ticketId } = supportTicketParamsSchema.parse(req.params);
  const body = updateSupportTicketSchema.parse(req.body);

  const data = await supportService.updateTicket(ticketId, body);
  res.status(200).json({ success: true, message: "Support ticket updated", data });
};
