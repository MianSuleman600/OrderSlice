// src/customer/orders/orders.route.ts

import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { rateLimiter } from "../../middleware/rateLimiter.js";
import * as ctrl from "./orders.controller.js";
import groupOrderRouter from "./group.route.js";

const router = Router();

const placeOrderLimiter = rateLimiter({
  windowMs: 60_000,
  max: 10,
  keyBy: "userId",
  message: "Too many orders placed — please wait before trying again",
});

router.post("/", placeOrderLimiter, asyncHandler(ctrl.placeOrder));
router.get("/", asyncHandler(ctrl.getOrders));
router.get("/:orderId", asyncHandler(ctrl.getOrderById));
router.patch("/:orderId/cancel", asyncHandler(ctrl.cancelOrder));
router.patch("/:orderId/confirm-delivery", asyncHandler(ctrl.confirmDelivery));

router.use("/group", groupOrderRouter);

export default router;
