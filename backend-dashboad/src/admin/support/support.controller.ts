import type { Request, Response } from "express";
import { supportTicketParamsSchema, updateSupportTicketSchema } from "./support.schema.js";
import supportService from "./support.service.js";

export const listTickets = async (req: Request, res: Response) => {
  const page = req.query.page ? parseInt(req.query.page as string) : 1;
  const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
  const data = await supportService.listTickets(page, limit);
  res.status(200).json({ success: true, data });
};

export const updateTicket = async (req: Request, res: Response) => {
  const { ticketId } = supportTicketParamsSchema.parse(req.params);
  const body = updateSupportTicketSchema.parse(req.body);

  const data = await supportService.updateTicket(ticketId, body);
  res.status(200).json({ success: true, message: "Support ticket updated", data });
};