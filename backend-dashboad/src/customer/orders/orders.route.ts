// src/customer/orders/orders.route.ts

import { Router } from "express";
import rateLimit from "express-rate-limit";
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

const orderIpLimiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Too many checkout attempts. Please try again in a minute." },
});

router.post("/", orderIpLimiter, placeOrderLimiter, asyncHandler(ctrl.placeOrder));
router.get("/", asyncHandler(ctrl.getOrders));
router.get("/:orderId", asyncHandler(ctrl.getOrderById));
router.post("/:orderId/reorder", placeOrderLimiter, asyncHandler(ctrl.reorderOrder));
router.patch("/:orderId/cancel", asyncHandler(ctrl.cancelOrder));
router.patch("/:orderId/confirm-delivery", asyncHandler(ctrl.confirmDelivery));

router.use("/group", groupOrderRouter);

export default router;
