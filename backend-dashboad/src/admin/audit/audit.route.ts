import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { listAuditLogs } from "./audit.controller.js";

const router = Router();
router.get("/audit-logs", asyncHandler(listAuditLogs));

export default router;