import { AdminSupportRepository } from "./support.repository.js";
import type { AdminSupportTicket } from "./support.repository.js";
import { AppError } from "../../utils/AppError.js";
import type { UpdateSupportTicketDTO } from "./support.schema.js";

const toDTO = (ticket: AdminSupportTicket) => ({
  id: ticket.id,
  subject: ticket.subject,
  message: ticket.description,
  shopName: ticket.shop?.profile?.shopName ?? "Unnamed shop",
  sentBy: ticket.shop?.owner?.user?.email ?? "Unknown",
  category: ticket.category,
  priority: ticket.priority,
  status: ticket.status,
  createdAt: ticket.createdAt.toISOString(),
  updatedAt: ticket.updatedAt.toISOString(),
  resolvedAt: ticket.resolvedAt ? ticket.resolvedAt.toISOString() : null,
});

class AdminSupportService {
  async listTickets(page = 1, limit = 50) {
    const skip = (page - 1) * limit;

    const { tickets, groups } = await AdminSupportRepository.findTicketsPaginated({
      skip,
      take: limit,
    });

    const stats = { open: 0, inReview: 0, critical: 0, resolved: 0 };
    let total = 0;
    for (const { status, priority, _count } of groups) {
      total += _count._all;
      if (status === "resolved" || status === "closed") {
        stats.resolved += _count._all;
        continue;
      }
      if (status === "open") stats.open += _count._all;
      if (status === "in_progress") stats.inReview += _count._all;
      if (priority === "high") stats.critical += _count._all;
    }
    return {
      stats,
      tickets: tickets.map(toDTO),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async updateTicket(ticketId: string, data: UpdateSupportTicketDTO) {
    const existing = await AdminSupportRepository.findTicketById(ticketId);
    if (!existing) throw new AppError("Support ticket not found", 404);

    const updated = await AdminSupportRepository.updateTicket(ticketId, {
      status: data.status,
      resolvedAt: data.status === "resolved" || data.status === "closed" ? existing.resolvedAt ?? new Date() : null,
    });

    return toDTO(updated);
  }
}

export default new AdminSupportService();
