import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { getInvites } from "./invite.controller.js";

const router = Router();

router.get("/invites", asyncHandler(getInvites));

export default router;
