import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { getTierDefaults } from "./plans.controller.js";

const router = Router();

router.get("/plans/tiers", asyncHandler(getTierDefaults));

export default router;
