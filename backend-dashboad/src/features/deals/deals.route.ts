import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  listDeals,
  getDeal,
  createDeal,
  updateDeal,
  deleteDeal,
  getActiveDeals,
} from "./deals.controller.js";

const router = Router();

router.get("/deals", asyncHandler(listDeals));
router.get("/deals/active", asyncHandler(getActiveDeals));
router.get("/deals/:dealId", asyncHandler(getDeal));
router.post("/deals", asyncHandler(createDeal));
router.patch("/deals/:dealId", asyncHandler(updateDeal));
router.delete("/deals/:dealId", asyncHandler(deleteDeal));

export default router;