import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { acknowledgeAlert, listAlerts, resolveAlert } from "./alerts.controller.js";

const router = Router();

router.get("/alerts", asyncHandler(listAlerts));
router.patch("/alerts/:alertId/acknowledge", asyncHandler(acknowledgeAlert));
router.patch("/alerts/:alertId/resolve", asyncHandler(resolveAlert));

export default router;
