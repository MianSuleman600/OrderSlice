import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { verifyInviteToken } from "../leads/lead.controller.js";

const router = Router();

router.get("/invites/verify/:token", asyncHandler(verifyInviteToken));

export default router;
