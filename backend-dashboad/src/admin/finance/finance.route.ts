import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { getFinanceHub, listFinanceShops } from "./finance.controller.js";

const router = Router();
router.get("/finance", asyncHandler(getFinanceHub));
router.get("/finance/shops", asyncHandler(listFinanceShops));
export default router;
