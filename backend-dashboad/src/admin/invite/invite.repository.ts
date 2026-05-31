// src/admin/invite/invite.repository.ts
//
// Data-access layer for invite management.

import { prisma } from "../../config/prisma.js";

export const InviteRepository = {
  async findLeadById(leadId: string) {
    return prisma.lead.findUnique({ where: { id: leadId } });
  },

  async expireLeadInvites(leadId: string) {
    return prisma.invite.updateMany({
      where: { leadId, used: false },
      data:  { expiresAt: new Date() },
    });
  },

  async findInviteByToken(token: string) {
    return prisma.invite.findUnique({ where: { token }, select: { id: true } });
  },

  async createInvite(data: {
    email: string;
    token: string;
    expiresAt: Date;
    leadId: string;
  }) {
    return prisma.invite.create({ data });
  },

  async updateLeadStatus(leadId: string, status: string) {
    return prisma.lead.update({ where: { id: leadId }, data: { status: status as any } });
  },

  async findAllInvites() {
    return prisma.invite.findMany({
      include: { lead: { select: { name: true, shopName: true } } },
      orderBy: { createdAt: "desc" },
    });
  },

  async findInvitesByLead(leadId: string) {
    return prisma.invite.findMany({
      where:   { leadId },
      orderBy: { createdAt: "desc" },
    });
  },

  async findInviteById(inviteId: string) {
    return prisma.invite.findUnique({ where: { id: inviteId } });
  },

  async updateInvite(inviteId: string, data: Record<string, unknown>) {
    return prisma.invite.update({ where: { id: inviteId }, data });
  },

  async findInviteByTokenWithLead(token: string) {
    return prisma.invite.findUnique({
      where:   { token },
      include: { lead: { select: { name: true, shopName: true, email: true } } },
    });
  },
};
