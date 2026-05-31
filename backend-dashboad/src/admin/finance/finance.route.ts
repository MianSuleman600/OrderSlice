import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { getFinanceHub } from "./finance.controller.js";

const router = Router();
router.get("/finance", asyncHandler(getFinanceHub));
export default router;
