import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { getTransactionsHub } from "./transactions.controller.js";

const router = Router();

router.get("/transactions", asyncHandler(getTransactionsHub));

export default router;
