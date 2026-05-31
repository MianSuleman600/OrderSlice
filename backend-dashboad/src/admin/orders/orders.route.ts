import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { listOrders } from "./orders.controller.js";

const router = Router();
router.get("/orders", asyncHandler(listOrders));
export default router;
