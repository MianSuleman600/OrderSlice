import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";

const ticketInclude = {
  shop: {
    include: {
      profile: { select: { shopName: true } },
      owner:   { include: { user: { select: { email: true } } } },
    },
  },
} satisfies Prisma.SupportTicketInclude;

export type AdminSupportTicket = Prisma.SupportTicketGetPayload<{
  include: typeof ticketInclude;
}>;

export const AdminSupportRepository = {
  /** Cross-tenant paginated tickets with shop + owner joined, newest-first. */
  async findTicketsPaginated(params: {
    skip: number;
    take: number;
    where?: Prisma.SupportTicketWhereInput;
  }) {
    const totals = prisma.supportTicket.groupBy({
      by: ["status", "priority"],
      where: params.where,
      _count: { _all: true },
    });
    const [tickets, groups] = await prisma.$transaction([
      prisma.supportTicket.findMany({
        skip: params.skip,
        take: params.take,
        where: params.where,
        include: ticketInclude,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      }),
      totals,
    ], { isolationLevel: "RepeatableRead" });
    return { tickets, groups };
  },

  async findTicketById(ticketId: string) {
    return prisma.supportTicket.findUnique({ where: { id: ticketId } });
  },

  async updateTicket(ticketId: string, data: Prisma.SupportTicketUpdateInput) {
    return prisma.supportTicket.update({
      where:   { id: ticketId },
      data,
      include: ticketInclude,
    });
  },
};
