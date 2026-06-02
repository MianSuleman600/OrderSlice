import type { SupportTicket } from "../../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { SupportRepository } from "./support.repository.js";
import type {
  CreateSupportTicketDTO,
  UpdateSupportTicketDTO,
  ListSupportTicketsQueryDTO,
} from "./support.schema.js";

const toDTO = (ticket: SupportTicket) => ({
  id: ticket.id,
  shopId: ticket.shopId,
  subject: ticket.subject,
  description: ticket.description,
  category: ticket.category,
  priority: ticket.priority,
  status: ticket.status,
  relatedOrderId: ticket.relatedOrderId,
  responseCount: ticket.responseCount,
  createdAt: ticket.createdAt.toISOString(),
  updatedAt: ticket.updatedAt.toISOString(),
  resolvedAt: ticket.resolvedAt ? ticket.resolvedAt.toISOString() : null,
});

export class SupportService {
  async listTickets(shopId: string, query: ListSupportTicketsQueryDTO) {
    const { page, limit, status } = query;
    const skip = (page - 1) * limit;

    const { tickets, total } = await SupportRepository.findManyByShop({
      where: { shopId, ...(status ? { status } : {}) },
      skip,
      take: limit,
    });

    return {
      tickets: tickets.map(toDTO),
      total,
      page,
      limit,
    };
  }

  async createTicket(shopId: string, data: CreateSupportTicketDTO) {
    const ticket = await SupportRepository.create({
      shopId,
      subject: data.subject,
      description: data.description,
      category: data.category,
      priority: data.priority,
      relatedOrderId: data.relatedOrderId ?? null,
    });

    return toDTO(ticket);
  }

  async getTicket(shopId: string, ticketId: string) {
    const ticket = await SupportRepository.findByIdForShop(shopId, ticketId);
    if (!ticket) throw new AppError("Support ticket not found", 404);
    return toDTO(ticket);
  }

  async updateTicket(shopId: string, ticketId: string, data: UpdateSupportTicketDTO) {
    const existing = await SupportRepository.findByIdForShop(shopId, ticketId);
    if (!existing) throw new AppError("Support ticket not found", 404);

    const updated = await SupportRepository.update(ticketId, {
      status: data.status,
      resolvedAt: data.status === "resolved" ? new Date() : null,
    });

    return toDTO(updated);
  }
}

export default new SupportService();
