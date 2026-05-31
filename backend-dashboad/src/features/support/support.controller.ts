import type { Request, Response } from "express";
import supportService from "./support.service.js";
import {
  createSupportTicketSchema,
  supportTicketParamsSchema,
  updateSupportTicketSchema,
  listSupportTicketsQuerySchema,
} from "./support.schema.js";

export const listTickets = async (req: Request, res: Response) => {
  const shopId = req.shopId!;
  const query = listSupportTicketsQuerySchema.parse(req.query);
  const data = await supportService.listTickets(shopId, query);
  res.status(200).json({ success: true, data });
};

export const createTicket = async (req: Request, res: Response) => {
  const shopId = req.shopId!;
  const body = createSupportTicketSchema.parse(req.body);
  const data = await supportService.createTicket(shopId, body);
  res.status(201).json({ success: true, message: "Support ticket created", data });
};

export const getTicket = async (req: Request, res: Response) => {
  const shopId = req.shopId!;
  const { ticketId } = supportTicketParamsSchema.parse(req.params);
  const data = await supportService.getTicket(shopId, ticketId);
  res.status(200).json({ success: true, data });
};

export const updateTicket = async (req: Request, res: Response) => {
  const shopId = req.shopId!;
  const { ticketId } = supportTicketParamsSchema.parse(req.params);
  const body = updateSupportTicketSchema.parse(req.body);
  const data = await supportService.updateTicket(shopId, ticketId, body);
  res.status(200).json({ success: true, message: "Support ticket updated", data });
};
