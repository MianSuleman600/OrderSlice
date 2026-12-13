// src/admin/invite/invites.service.ts
//
// Business logic layer — delegates DB access to the repository.

import crypto from "crypto";
import { prisma } from "../../config/prisma.js";
import { lockInvitedLead } from "../../services/invite-claim.js";
import { logger } from "../../lib/logger.js";
import type { ConfirmLeadDTO } from "../leads/lead.schema.js";
import { InviteRepository } from "./invite.repository.js";
import { AppError } from "../../utils/AppError.js";
import { sendInviteEmail } from "../../utils/sendInviteEmail.js";
import { buildInviteUrl } from "../shared/admin.utils.js";
import type { CreateInviteDTO } from "./invite.schema.js";

const INVITE_RANDOM_DIGITS = 6;
const INVITE_RANDOM_BYTES = 12;

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

const emailSlug = (email: string): string => {
  const localPart = normalizeEmail(email).split("@")[0] ?? "invite";
  const sanitized = localPart.replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase();
  return sanitized || "invite";
};

const randomDigits = (length: number): string => {
  const max = 10 ** length;
  return crypto.randomInt(0, max).toString().padStart(length, "0");
};

function generateInviteToken(email: string): string {
  return `${emailSlug(email)}-${randomDigits(INVITE_RANDOM_DIGITS)}-${crypto.randomBytes(INVITE_RANDOM_BYTES).toString("hex")}`;
}

async function deliverInvite(input: Parameters<typeof sendInviteEmail>[0]) {
  try {
    return await sendInviteEmail(input);
  } catch {
    logger.warn("Invite delivery failed; the saved link can still be shared");
    return false;
  }
}

export async function createInvite(leadId: string, data: CreateInviteDTO, terms?: ConfirmLeadDTO) {
  const { lead, invite } = await prisma.$transaction(async tx => {
    const current = await lockInvitedLead(tx, leadId);
    const email = normalizeEmail(current.email);
    const token = generateInviteToken(email);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + data.expiresInDays * 86_400_000);

    const lead = await tx.lead.update({
      where: { id: leadId },
      data: {
        status: "invited",
        ...(terms && {
          finalPlanId: terms.finalPlanId,
          finalAmount: terms.finalAmount,
          billingInterval: terms.billingInterval,
          negotiationNote: terms.negotiationNote ?? null,
        }),
      },
    });
    await tx.invite.updateMany({
      where: { leadId, used: false, expiresAt: { gt: now } },
      data: { expiresAt: now },
    });
    const invite = await tx.invite.create({ data: { email, token, expiresAt, leadId } });
    return { lead, invite };
  });

  const inviteUrl = buildInviteUrl(invite.token);
  const emailSent = await deliverInvite({
    to: invite.email,
    ownerName: lead.name,
    shopName: lead.shopName,
    inviteUrl,
    expiresAt: invite.expiresAt,
  });

  return {
    lead,
    invite: { id: invite.id, email: invite.email, expiresAt: invite.expiresAt, inviteUrl, emailSent },
  };
}

export async function listInvites() {
  const invites = await InviteRepository.findAllInvites();

  return invites.map((invite) => ({
    id: invite.id,
    email: invite.email,
    expiresAt: invite.expiresAt.toISOString(),
    used: invite.used,
    inviteUrl: buildInviteUrl(invite.token),
    lead: invite.lead,
  }));
}

export async function listInvitesByLead(leadId: string) {
  const lead = await InviteRepository.findLeadById(leadId);
  if (!lead) throw new AppError("Lead not found", 404);

  const invites = await InviteRepository.findInvitesByLead(leadId);

  return invites.map((invite) => ({
    id: invite.id,
    email: invite.email,
    token: invite.token,
    used: invite.used,
    expiresAt: invite.expiresAt,
    createdAt: invite.createdAt,
    inviteUrl: buildInviteUrl(invite.token),
  }));
}

export async function revokeInvite(inviteId: string) {
  const result = await InviteRepository.revokeUnusedInvite(inviteId, new Date());
  if (result.count === 1) return;
  const invite = await InviteRepository.findInviteById(inviteId);
  if (!invite) throw new AppError("Invite not found", 404);
  if (invite.used) throw new AppError("Invite already used and cannot be revoked", 400);

}

export async function resendInviteEmail(leadId: string): Promise<{ id: string; email: string; expiresAt: Date; inviteUrl: string; emailSent: boolean }> {
  const lead = await InviteRepository.findLeadById(leadId);
  if (!lead) throw new AppError("Lead not found", 404);
  if (lead.status === "converted") throw new AppError("This lead has already registered", 400);
  if (lead.status === "rejected") throw new AppError("This lead has been rejected", 400);

  const activeInvites = await InviteRepository.findInvitesByLead(leadId);
  const latestInvite = activeInvites.find((inv) => !inv.used && inv.expiresAt > new Date());

  if (!latestInvite) throw new AppError("No active invite found. Please generate a new invite first.", 400);

  const inviteUrl = buildInviteUrl(latestInvite.token);

  const emailSent = await deliverInvite({
    to: latestInvite.email,
    ownerName: lead.name,
    shopName: lead.shopName,
    inviteUrl,
    expiresAt: latestInvite.expiresAt,
  });

  return {
    id: latestInvite.id,
    email: latestInvite.email,
    expiresAt: latestInvite.expiresAt,
    emailSent,
    inviteUrl,
  };
}

export async function verifyInviteToken(token: string) {
  const invite = await InviteRepository.findInviteByTokenWithLead(token);

  if (!invite) throw new AppError("Invalid invite token", 400);
  if (invite.used) throw new AppError("This invite has already been used", 400);
  if (invite.expiresAt <= new Date() || invite.lead.status === "converted" || invite.lead.status === "rejected") {
    throw new AppError("This invite is no longer active", 400);
  }

  return {
    email: invite.email,
    ownerName: invite.lead.name,
    shopName: invite.lead.shopName,
    expiresAt: invite.expiresAt,
  };
}
