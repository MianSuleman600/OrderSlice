import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { getCommission, updateCommission } from "./commission.controller.js";

const router = Router();

router.get("/commission", asyncHandler(getCommission));
router.put("/commission", asyncHandler(updateCommission));

export default router;
