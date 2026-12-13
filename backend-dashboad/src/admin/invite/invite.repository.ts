// src/admin/invite/invite.repository.ts
//
// Data-access layer for invite management.

import { prisma } from "../../config/prisma.js";

export const InviteRepository = {
  async findLeadById(leadId: string) {
    return prisma.lead.findUnique({ where: { id: leadId } });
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

  async revokeUnusedInvite(inviteId: string, now: Date) {
    return prisma.invite.updateMany({ where: { id: inviteId, used: false, expiresAt: { gt: now } }, data: { expiresAt: now } });
  },

  async findInviteByTokenWithLead(token: string) {
    return prisma.invite.findUnique({
      where:   { token },
      include: { lead: { select: { name: true, shopName: true, email: true, status: true } } },
    });
  },
};
