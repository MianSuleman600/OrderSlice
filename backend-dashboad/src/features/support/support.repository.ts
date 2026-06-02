import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";

export const SupportRepository = {
  /** Paginated tickets for a shop, newest-first, with the matching total. */
  async findManyByShop(params: {
    where: Prisma.SupportTicketWhereInput;
    skip: number;
    take: number;
  }) {
    const [tickets, total] = await Promise.all([
      prisma.supportTicket.findMany({
        where: params.where,
        skip: params.skip,
        take: params.take,
        orderBy: { createdAt: "desc" },
      }),
      prisma.supportTicket.count({ where: params.where }),
    ]);
    return { tickets, total };
  },

  async findByIdForShop(shopId: string, ticketId: string) {
    return prisma.supportTicket.findFirst({ where: { id: ticketId, shopId } });
  },

  async create(data: Prisma.SupportTicketUncheckedCreateInput) {
    return prisma.supportTicket.create({ data });
  },

  async update(ticketId: string, data: Prisma.SupportTicketUpdateInput) {
    return prisma.supportTicket.update({ where: { id: ticketId }, data });
  },
};
