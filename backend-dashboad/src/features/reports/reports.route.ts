import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { downloadReport, listReports } from "./reports.controller.js";

const router = Router();

router.get("/reports", asyncHandler(listReports));
router.get("/reports/:reportType/download", asyncHandler(downloadReport));

export default router;
