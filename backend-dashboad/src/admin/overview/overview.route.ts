import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { getIncomeChart, getOverview } from "./overview.controller.js";

const router = Router();

router.get("/overview", asyncHandler(getOverview));
router.get("/income-chart", asyncHandler(getIncomeChart));

export default router;
