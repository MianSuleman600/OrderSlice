// src/customer/orders/orders.route.ts

import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as ctrl from "./orders.controller.js";
import groupOrderRouter from "./group.route.js";

const router = Router();

router.post("/", asyncHandler(ctrl.placeOrder));
router.get("/", asyncHandler(ctrl.getOrders));
router.get("/:orderId", asyncHandler(ctrl.getOrderById));
router.patch("/:orderId/cancel", asyncHandler(ctrl.cancelOrder));
router.patch("/:orderId/confirm-delivery", asyncHandler(ctrl.confirmDelivery));

router.use("/group", groupOrderRouter);

export default router;
