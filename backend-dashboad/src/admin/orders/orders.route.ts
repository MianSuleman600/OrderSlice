import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { listOrders } from "./orders.controller.js";
import orderDetailsRouter from "./orderDetails.route.js";

const router = Router();
router.get("/orders", asyncHandler(listOrders));
router.use(orderDetailsRouter);
export default router;
