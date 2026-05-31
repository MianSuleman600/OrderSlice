import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";

const ticketInclude = {
  shop: {
    include: {
      profile: { select: { shopName: true } },
      owner:   { include: { user: { select: { email: true } } } },
    },
  },
} satisfies Prisma.NotificationInclude;

export const AdminSupportRepository = {
  async findTickets() {
    return prisma.notification.findMany({
      where: {
        OR: [{ type: "warning" }, { type: "error" }, { referenceType: "system" }],
      },
      include: ticketInclude,
      orderBy: { createdAt: "desc" },
    });
  },

  async findTicketsPaginated(params: {
    skip: number;
    take: number;
    where: Prisma.NotificationWhereInput;
  }) {
    const [tickets, total] = await Promise.all([
      prisma.notification.findMany({
        skip: params.skip,
        take: params.take,
        where: params.where,
        include: ticketInclude,
        orderBy: { createdAt: "desc" },
      }),
      prisma.notification.count({ where: params.where }),
    ]);
    return { tickets, total };
  },

  async findTicketById(ticketId: string) {
    return prisma.notification.findUnique({ where: { id: ticketId } });
  },

  async updateTicket(ticketId: string, data: Prisma.NotificationUpdateInput) {
    return prisma.notification.update({
      where:   { id: ticketId },
      data,
      include: ticketInclude,
    });
  },
};