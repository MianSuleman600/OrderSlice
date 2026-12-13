import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";

const invitesSelect = {
  orderBy: { createdAt: "desc" as const },
  select:  { token: true, used: true, expiresAt: true },
};

export const LeadRepository = {
  async findByEmail(email: string) {
    return prisma.lead.findUnique({ where: { email } });
  },

  async create(data: Prisma.LeadUncheckedCreateInput) {
    return prisma.lead.create({
      data,
      include: { invites: true },
    });
  },

  async findMany(where: Prisma.LeadWhereInput) {
    return prisma.lead.findMany({
      where,
      include: {
        invites: {
          ...invitesSelect,
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async findManyPaginated(params: {
    skip: number;
    take: number;
    where: Prisma.LeadWhereInput;
    orderBy: Prisma.LeadOrderByWithRelationInput;
  }) {
    const [leads, total] = await Promise.all([
      prisma.lead.findMany({
        skip: params.skip,
        take: params.take,
        where: params.where,
        include: {
          invites: { ...invitesSelect, take: 1 },
        },
        orderBy: params.orderBy,
      }),
      prisma.lead.count({ where: params.where }),
    ]);
    return { leads, total };
  },

  async findById(leadId: string) {
    return prisma.lead.findUnique({
      where:   { id: leadId },
      include: {
        invites: invitesSelect,
      },
    });
  },

  async findByIdSimple(leadId: string) {
    return prisma.lead.findUnique({ where: { id: leadId } });
  },

  async update(leadId: string, data: Prisma.LeadUpdateInput) {
    return prisma.lead.update({
      where:   { id: leadId },
      data,
      include: { invites: { select: { token: true, used: true, expiresAt: true } } },
    });
  },

  async deleteById(leadId: string) {
    return prisma.lead.delete({ where: { id: leadId } });
  },
};