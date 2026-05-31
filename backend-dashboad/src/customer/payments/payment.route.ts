import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { confirmOrderPayment, initiateOrderPayment, getOrderPaymentStatus } from "./payment.controller.js";

const router = Router();

router.post("/initiate", asyncHandler(initiateOrderPayment));
router.get("/status/:orderId", asyncHandler(getOrderPaymentStatus));
router.post("/confirm/:transactionId", asyncHandler(confirmOrderPayment));

export default router;
