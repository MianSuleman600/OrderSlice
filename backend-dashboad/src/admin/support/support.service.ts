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

    const { tickets, total } = await AdminSupportRepository.findTicketsPaginated({
      skip,
      take: limit,
    });

    const mapped = tickets.map(toDTO);

    return {
      stats: {
        open: mapped.filter((ticket) => ticket.status === "open").length,
        inReview: mapped.filter((ticket) => ticket.status === "in_progress").length,
        critical: mapped.filter(
          (ticket) =>
            ticket.priority === "high" &&
            ticket.status !== "resolved" &&
            ticket.status !== "closed",
        ).length,
        resolved: mapped.filter(
          (ticket) => ticket.status === "resolved" || ticket.status === "closed",
        ).length,
      },
      tickets: mapped,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async updateTicket(ticketId: string, data: UpdateSupportTicketDTO) {
    const existing = await AdminSupportRepository.findTicketById(ticketId);
    if (!existing) throw new AppError("Support ticket not found", 404);

    const updated = await AdminSupportRepository.updateTicket(ticketId, {
      status: data.status,
      resolvedAt: data.status === "resolved" ? new Date() : null,
    });

    return toDTO(updated);
  }
}

export default new AdminSupportService();
