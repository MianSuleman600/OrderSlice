import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as ctrl from "./loyalty.controller.js";

const router = Router();

// Customer-facing loyalty routes
// Mounted at /api/v1/customer/loyalty via customer/index.ts
router.get("/balance", asyncHandler(ctrl.getBalance));
router.get("/rewards", asyncHandler(ctrl.getRewards));
router.post("/redeem", asyncHandler(ctrl.redeemPoints));

export default router;
