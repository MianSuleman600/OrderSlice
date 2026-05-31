import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";
import type { CreateSupportTicketDTO, UpdateSupportTicketDTO, ListSupportTicketsQueryDTO } from "./support.schema.js";

const STATUS_MAP: Record<string, "open" | "in_progress" | "resolved" | "closed"> = {
  submitted: "open",
  "in-review": "in_progress",
  resolved: "resolved",
  closed: "closed",
};

const REVERSE_STATUS_MAP: Record<string, string> = {
  open: "submitted",
  in_progress: "in-review",
  resolved: "resolved",
  closed: "closed",
};

export class SupportService {
  async listTickets(shopId: string, query: ListSupportTicketsQueryDTO) {
    const { page, limit, status } = query;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {
      shopId,
      referenceType: "support",
    };

    if (status) {
      const dbStatus = REVERSE_STATUS_MAP[status];
      if (dbStatus === "resolved" || dbStatus === "closed") {
        where.readAt = dbStatus === "resolved" ? { not: null } : undefined;
      }
    }

    const [tickets, total] = await Promise.all([
      prisma.notification.findMany({
        where: where as never,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.notification.count({ where: where as never }),
    ]);

    const mapped = tickets.map((t) => ({
      id: t.id,
      shopId: t.shopId,
      subject: t.title,
      description: t.message,
      category: "other" as const,
      priority: (t.type === "error" ? "high" : "medium") as "low" | "medium" | "high",
      status: STATUS_MAP[t.readAt ? "resolved" : "submitted"] ?? "open",
      responseCount: 0,
      createdAt: t.createdAt.toISOString(),
      updatedAt: (t.readAt ?? t.createdAt).toISOString(),
    }));

    return {
      tickets: mapped,
      total,
      page,
      limit,
    };
  }

  async createTicket(shopId: string, data: CreateSupportTicketDTO) {
    const ticket = await prisma.notification.create({
      data: {
        shopId,
        title: data.subject,
        message: data.description,
        type: data.priority === "high" ? "error" : "warning",
        referenceType: "support",
      },
    });

    return {
      id: ticket.id,
      shopId: ticket.shopId,
      subject: ticket.title,
      description: ticket.message,
      category: data.category,
      priority: data.priority,
      status: "open" as const,
      responseCount: 0,
      createdAt: ticket.createdAt.toISOString(),
      updatedAt: ticket.createdAt.toISOString(),
    };
  }

  async getTicket(shopId: string, ticketId: string) {
    const ticket = await prisma.notification.findFirst({
      where: { id: ticketId, shopId, referenceType: "support" },
    });

    if (!ticket) throw new AppError("Support ticket not found", 404);

    return {
      id: ticket.id,
      shopId: ticket.shopId,
      subject: ticket.title,
      description: ticket.message,
      category: "other" as const,
      priority: (ticket.type === "error" ? "high" : "medium") as "low" | "medium" | "high",
      status: STATUS_MAP[ticket.readAt ? "resolved" : "submitted"] ?? "open",
      responseCount: 0,
      createdAt: ticket.createdAt.toISOString(),
      updatedAt: (ticket.readAt ?? ticket.createdAt).toISOString(),
    };
  }

  async updateTicket(shopId: string, ticketId: string, data: UpdateSupportTicketDTO) {
    const existing = await prisma.notification.findFirst({
      where: { id: ticketId, shopId, referenceType: "support" },
    });

    if (!existing) throw new AppError("Support ticket not found", 404);

    const updateData: Record<string, unknown> = {};
    if (data.status === "resolved" || data.status === "closed") {
      updateData.readAt = new Date();
    }
    if (data.status === "open") {
      updateData.readAt = null;
    }

    const updated = await prisma.notification.update({
      where: { id: ticketId },
      data: updateData as never,
    });

    return {
      id: updated.id,
      shopId: updated.shopId,
      subject: updated.title,
      description: updated.message,
      category: "other" as const,
      priority: (updated.type === "error" ? "high" : "medium") as "low" | "medium" | "high",
      status: data.status,
      responseCount: 0,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: (updated.readAt ?? updated.createdAt).toISOString(),
    };
  }
}

export default new SupportService();
