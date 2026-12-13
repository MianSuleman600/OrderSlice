import type { Prisma } from "../../../generated/prisma/client.js";
import { LeadStatus } from "../../../generated/prisma/enums.js";
import { LeadRepository } from "./lead.repository.js";
import { notifyOperations } from "../shared/operations-email.js";
import { AppError } from "../../utils/AppError.js";
import { buildInviteUrl } from "../shared/admin.utils.js";
import { planBillingIntervals } from "../../services/subscription-period.js";
import { HYBRID_PLAN_ID } from "../../features/billing/billing.terms.js";
import { PlanService } from "../../services/plan.service.js";
import { createInvite } from "../invite/invites.service.js";
import type { CreateLeadDTO, UpdateLeadDTO, ConfirmLeadDTO } from "./lead.schema.js";

const mapLead = (lead: {
  id: string;
  name: string;
  shopName: string;
  phone: string;
  email: string;
  status: string;
  planId: string | null;
  finalPlanId?: string | null;
  finalAmount?: unknown;
  billingInterval?: string | null;
  negotiationNote?: string | null;
  createdAt: Date;
  invites?: Array<{ token: string; used: boolean; expiresAt: Date }>;
}) => {
  const latestActiveInvite = lead.invites?.find((invite) => !invite.used && invite.expiresAt > new Date());

  return {
    id: lead.id,
    name: lead.name,
    shopName: lead.shopName,
    phone: lead.phone,
    email: lead.email,
    status: lead.status,
    planId: lead.planId,
    finalPlanId: lead.finalPlanId ?? null,
    finalAmount: lead.finalAmount != null ? Number(lead.finalAmount) : null,
    billingInterval: lead.billingInterval ?? null,
    negotiationNote: lead.negotiationNote ?? null,
    createdAt: lead.createdAt.toISOString(),
    ...(latestActiveInvite ? { inviteUrl: buildInviteUrl(latestActiveInvite.token) } : {}),
  };
};

export async function createLead(data: CreateLeadDTO) {
  const email = data.email.trim().toLowerCase();
  const existing = await LeadRepository.findByEmail(email);
  if (existing) throw new AppError("A lead with this email already exists", 409);

  if (!await PlanService.getById(data.planId)) throw new AppError("Plan not found", 400);
  const lead = await LeadRepository.create({ ...data, email });
  void notifyOperations("New shop lead", `${lead.shopName} submitted an application. Review it in the Admin Dashboard.`);
  return mapLead(lead);
}

export async function listLeads(filters?: { status?: string; page?: number; limit?: number; search?: string }) {
  const where: Prisma.LeadWhereInput = {};
  if (filters?.status) {
    where.status = filters.status as typeof LeadStatus[keyof typeof LeadStatus];
  }
  if (filters?.search) {
    const s = filters.search.toLowerCase();
    where.OR = [
      { name: { contains: s, mode: "insensitive" } },
      { shopName: { contains: s, mode: "insensitive" } },
      { email: { contains: s, mode: "insensitive" } },
      { phone: { contains: s, mode: "insensitive" } },
    ];
  }

  const page = filters?.page ?? 1;
  const limit = filters?.limit ?? 50;
  const skip = (page - 1) * limit;

  const { leads, total } = await LeadRepository.findManyPaginated({
    skip, take: limit, where, orderBy: { createdAt: "desc" },
  });

  return {
    leads: leads.map(mapLead),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function getLeadById(leadId: string) {
  const lead = await LeadRepository.findById(leadId);

  if (!lead) throw new AppError("Lead not found", 404);
  return mapLead(lead);
}

export async function confirmAndInvite(leadId: string, data: ConfirmLeadDTO) {
  const plan = await PlanService.getById(data.finalPlanId);
  if (!plan) throw new AppError("Plan not found", 400);
  if (data.finalPlanId === HYBRID_PLAN_ID && data.finalAmount !== plan.pricing.monthly) {
    throw new AppError("Hybrid pricing has changed or the entered fee differs. Refresh the plan before sending the invite.", 409);
  }
  if (!planBillingIntervals(plan.pricing).includes(data.billingInterval)) {
    throw new AppError("This plan is not offered for the selected billing interval", 400);
  }

  const { lead, invite } = await createInvite(leadId, { expiresInDays: data.expiresInDays }, data);
  return { lead: { ...mapLead(lead), inviteUrl: invite.inviteUrl }, invite };
}

export async function updateLead(leadId: string, data: UpdateLeadDTO) {
  const lead = await LeadRepository.findByIdSimple(leadId);
  if (!lead) throw new AppError("Lead not found", 404);

  const updateData: Prisma.LeadUpdateInput = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.shopName !== undefined) updateData.shopName = data.shopName;
  if (data.phone !== undefined) updateData.phone = data.phone;
  if (data.status !== undefined) updateData.status = data.status as typeof LeadStatus[keyof typeof LeadStatus];

  const updated = await LeadRepository.update(leadId, updateData);
  return mapLead(updated);
}

export async function deleteLead(leadId: string) {
  const lead = await LeadRepository.findByIdSimple(leadId);
  if (!lead) throw new AppError("Lead not found", 404);
  await LeadRepository.deleteById(leadId);
}
