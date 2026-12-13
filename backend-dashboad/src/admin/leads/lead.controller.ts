import type { Request, Response } from "express";
import * as LeadsService from "./lead.service.js";
import * as InvitesService from "../invite/invites.service.js";
import { auditLog, requestContext } from "../../core/auth/auth.audit.js";
import {
  createLeadSchema,
  updateLeadSchema,
  confirmLeadSchema,
  leadParamsSchema,
  leadQuerySchema,
} from "./lead.schema.js";
import {
  createInviteSchema,
  inviteParamsSchema,
  verifyTokenSchema,
} from "../invite/invite.schema.js";

export const createLead = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const parsed = createLeadSchema.parse(req.body);
  const lead = await LeadsService.createLead(parsed);
  return res.status(201).json({ success: true, message: "Lead created", data: lead });
};

export const listLeads = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const query = leadQuerySchema.parse(req.query);
  const leads = await LeadsService.listLeads({
    status: query.status,
    page: query.page,
    limit: query.limit,
    search: query.search,
  });
  return res.status(200).json({ success: true, data: leads });
};

export const getLead = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const { leadId } = leadParamsSchema.parse(req.params);
  const lead = await LeadsService.getLeadById(leadId);
  return res.status(200).json({ success: true, data: lead });
};

export const updateLead = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const { leadId } = leadParamsSchema.parse(req.params);
  const body = updateLeadSchema.parse(req.body);
  const lead = await LeadsService.updateLead(leadId, body);
  return res.status(200).json({ success: true, message: "Lead updated", data: lead });
};

export const deleteLead = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const { leadId } = leadParamsSchema.parse(req.params);
  await LeadsService.deleteLead(leadId);
  return res.status(200).json({ success: true, message: "Lead deleted" });
};

export const confirmLeadAndInvite = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const { leadId } = leadParamsSchema.parse(req.params);
  const body = confirmLeadSchema.parse(req.body);
  const result = await LeadsService.confirmAndInvite(leadId, body);
  auditLog("admin.invitation.created", {
    userId: req.user?.id, ...requestContext(req),
    metadata: { leadId, inviteId: result.invite.id, planId: body.finalPlanId, billingInterval: body.billingInterval, emailSent: result.invite.emailSent },
  });
  return res.status(201).json({
    success: true,
    message: result.invite.emailSent ? "Plan confirmed and invitation emailed" : "Plan confirmed and invite link ready",
    data: result,
  });
};

export const createInvite = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const { leadId } = leadParamsSchema.parse(req.params);
  const body = createInviteSchema.parse(req.body);
  const { invite } = await InvitesService.createInvite(leadId, body);
  auditLog("admin.invitation.created", {
    userId: req.user?.id, ...requestContext(req), metadata: { leadId, inviteId: invite.id, emailSent: invite.emailSent },
  });
  return res.status(201).json({
    success: true,
    message: invite.emailSent ? "Invitation emailed" : "Invite link ready",
    data: invite,
  });
};

export const listInvites = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const { leadId } = leadParamsSchema.parse(req.params);
  const invites = await InvitesService.listInvitesByLead(leadId);
  return res.status(200).json({ success: true, data: invites });
};

export const revokeInvite = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const { inviteId } = inviteParamsSchema.parse(req.params);
  await InvitesService.revokeInvite(inviteId);
  auditLog("admin.invitation.revoked", { userId: req.user?.id, ...requestContext(req), metadata: { inviteId } });
  return res.status(200).json({ success: true, message: "Invite revoked" });
};

export const resendInvite = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const { leadId } = leadParamsSchema.parse(req.params);
  const result = await InvitesService.resendInviteEmail(leadId);
  auditLog("admin.invitation.resent", {
    userId: req.user?.id, ...requestContext(req), metadata: { leadId, inviteId: result.id, emailSent: result.emailSent },
  });
  return res.status(200).json({
    success: true,
    message: result.emailSent ? "Invitation emailed" : "Invite link ready to share manually",
    data: result,
  });
};

export const verifyInviteToken = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  const { token } = verifyTokenSchema.parse(req.params);
  const info = await InvitesService.verifyInviteToken(token);
  return res.status(200).json({ success: true, data: info });
};
