// src/admin/invite/invites.service.ts
//
// Business logic layer — delegates DB access to the repository.

import crypto from "crypto";
import { InviteRepository } from "./invite.repository.js";
import { AppError } from "../../utils/AppError.js";
import { sendInviteEmail } from "../../utils/sendInviteEmail.js";
import { buildInviteUrl } from "../shared/admin.utils.js";
import type { CreateInviteDTO } from "./invite.schema.js";

const INVITE_RANDOM_DIGITS = 6;
const INVITE_RANDOM_BYTES = 12;
const MAX_TOKEN_ATTEMPTS = 5;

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

async function generateUniqueInviteToken(email: string): Promise<string> {
  const slug = emailSlug(email);

  for (let attempt = 0; attempt < MAX_TOKEN_ATTEMPTS; attempt += 1) {
    const token = `${slug}-${randomDigits(INVITE_RANDOM_DIGITS)}-${crypto.randomBytes(INVITE_RANDOM_BYTES).toString("hex")}`;
    const existing = await InviteRepository.findInviteByToken(token);
    if (!existing) return token;
  }

  throw new AppError("Failed to generate a unique invite token. Please try again.", 500);
}

export async function createInvite(leadId: string, data: CreateInviteDTO) {
  const lead = await InviteRepository.findLeadById(leadId);
  if (!lead) throw new AppError("Lead not found", 404);

  if (lead.status === "converted") throw new AppError("This lead has already registered", 400);
  if (lead.status === "rejected") throw new AppError("This lead has been rejected", 400);

  await InviteRepository.expireLeadInvites(leadId);

  const email = normalizeEmail(lead.email);
  const token = await generateUniqueInviteToken(email);
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + data.expiresInDays);

  const invite = await InviteRepository.createInvite({
    email,
    token,
    expiresAt,
    leadId: lead.id,
  });

  const inviteUrl = buildInviteUrl(token);

  await sendInviteEmail({
    to: email,
    ownerName: lead.name,
    shopName: lead.shopName,
    inviteUrl,
    expiresAt,
  });

  await InviteRepository.updateLeadStatus(leadId, "invited");

  return {
    id: invite.id,
    email: invite.email,
    expiresAt: invite.expiresAt,
    inviteUrl,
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
  const invite = await InviteRepository.findInviteById(inviteId);
  if (!invite) throw new AppError("Invite not found", 404);
  if (invite.used) throw new AppError("Invite already used and cannot be revoked", 400);

  await InviteRepository.updateInvite(inviteId, { expiresAt: new Date() });
}

export async function resendInviteEmail(leadId: string): Promise<{ id: string; email: string; expiresAt: Date; inviteUrl: string }> {
  const lead = await InviteRepository.findLeadById(leadId);
  if (!lead) throw new AppError("Lead not found", 404);
  if (lead.status === "converted") throw new AppError("This lead has already registered", 400);
  if (lead.status === "rejected") throw new AppError("This lead has been rejected", 400);

  const activeInvites = await InviteRepository.findInvitesByLead(leadId);
  const latestInvite = activeInvites.find((inv) => !inv.used && inv.expiresAt > new Date());

  if (!latestInvite) throw new AppError("No active invite found. Please generate a new invite first.", 400);

  const inviteUrl = buildInviteUrl(latestInvite.token);

  await sendInviteEmail({
    to: lead.email,
    ownerName: lead.name,
    shopName: lead.shopName,
    inviteUrl,
    expiresAt: latestInvite.expiresAt,
  });

  return {
    id: latestInvite.id,
    email: latestInvite.email,
    expiresAt: latestInvite.expiresAt,
    inviteUrl,
  };
}

export async function verifyInviteToken(token: string) {
  const invite = await InviteRepository.findInviteByTokenWithLead(token);

  if (!invite) throw new AppError("Invalid invite token", 400);
  if (invite.used) throw new AppError("This invite has already been used", 400);
  if (invite.expiresAt < new Date()) throw new AppError("This invite has expired", 400);

  return {
    email: invite.email,
    ownerName: invite.lead.name,
    shopName: invite.lead.shopName,
    expiresAt: invite.expiresAt,
  };
}
