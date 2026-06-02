import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  confirmLeadAndInvite,
  createInvite,
  createLead,
  deleteLead,
  getLead,
  listInvites,
  listLeads,
  resendInvite,
  revokeInvite,
  updateLead,
  verifyInviteToken,
} from "./lead.controller.js";

const router = Router();

router.post("/leads", asyncHandler(createLead));
router.get("/leads", asyncHandler(listLeads));
router.get("/leads/:leadId", asyncHandler(getLead));
router.patch("/leads/:leadId", asyncHandler(updateLead));
router.delete("/leads/:leadId", asyncHandler(deleteLead));
router.post("/leads/:leadId/confirm-invite", asyncHandler(confirmLeadAndInvite));
router.post("/leads/:leadId/resend-invite", asyncHandler(resendInvite));
router.post("/leads/:leadId/invites", asyncHandler(createInvite));
router.get("/leads/:leadId/invites", asyncHandler(listInvites));
router.delete("/invites/:inviteId", asyncHandler(revokeInvite));
router.get("/invites/verify/:token", asyncHandler(verifyInviteToken));

export default router;
