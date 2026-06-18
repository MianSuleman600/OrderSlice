import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { confirmOrderPayment, initiateOrderPayment, getOrderPaymentStatus, pollPaymentStatus } from "./payment.controller.js";

const router = Router();

router.post("/initiate", asyncHandler(initiateOrderPayment));
router.get("/status/:orderId", asyncHandler(getOrderPaymentStatus));
// Lightweight poll endpoint — frontend calls every 3s after EasyPaisa return
// until status is no longer "pending". Returns only { status, paymentStatus }.
router.get("/poll/:transactionId", asyncHandler(pollPaymentStatus));
router.post("/confirm/:transactionId", asyncHandler(confirmOrderPayment));

export default router;
