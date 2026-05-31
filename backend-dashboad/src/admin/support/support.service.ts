import { NotificationType } from "../../../generated/prisma/enums.js";
import { AdminSupportRepository } from "./support.repository.js";
import { AppError } from "../../utils/AppError.js";
import type { UpdateSupportTicketDTO } from "./support.schema.js";

const mapSupportStatus = (readAt: Date | null, type: string): "submitted" | "in-review" | "resolved" => {
  if (readAt) return "resolved";
  if (type === "warning") return "in-review";
  return "submitted";
};

class AdminSupportService {
  async listTickets(page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const where = {
      OR: [{ type: "warning" as const }, { type: "error" as const }, { referenceType: "system" }],
    };

    const { tickets, total } = await AdminSupportRepository.findTicketsPaginated({
      skip, take: limit, where,
    });

    const mapped = tickets.map((ticket) => ({
      id: ticket.id,
      subject: ticket.title,
      message: ticket.message,
      shopName: ticket.shop.profile?.shopName ?? "Unnamed shop",
      sentBy: ticket.shop.owner.user.email,
      priority: ticket.type === "error" ? "high" : "medium",
      status: mapSupportStatus(ticket.readAt, ticket.type),
      updatedAt: (ticket.readAt ?? ticket.createdAt).toISOString(),
    }));

    return {
      stats: {
        open: mapped.filter((ticket) => ticket.status !== "resolved").length,
        inReview: mapped.filter((ticket) => ticket.status === "in-review").length,
        critical: mapped.filter((ticket) => ticket.priority === "high" && ticket.status !== "resolved").length,
        resolved: mapped.filter((ticket) => ticket.status === "resolved").length,
      },
      tickets: mapped,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async updateTicket(ticketId: string, data: UpdateSupportTicketDTO) {
    const existing = await AdminSupportRepository.findTicketById(ticketId);
    if (!existing) throw new AppError("Support ticket not found", 404);

    const updated = await AdminSupportRepository.updateTicket(ticketId, {
      readAt: data.status === "resolved" ? new Date() : null,
      type:
        data.status === "in-review"
          ? NotificationType.warning
          : data.status === "resolved"
            ? existing.type
            : NotificationType.error,
    });

    return {
      id: updated.id,
      subject: updated.title,
      message: updated.message,
      shopName: updated.shop.profile?.shopName ?? "Unnamed shop",
      sentBy: updated.shop.owner.user.email,
      priority: updated.type === "error" ? "high" : "medium",
      status: mapSupportStatus(updated.readAt, updated.type),
      updatedAt: (updated.readAt ?? updated.createdAt).toISOString(),
    };
  }
}

export default new AdminSupportService();