import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  createOrderPayment,
  confirmPayment,
  refundPayment,
  getTransaction,
  listTransactions,
  saveGatewayConfig,
  getGatewayConfig,
  listGatewayConfigs,
  requestPayout,
  listPayouts,
  getPaymentSummary,
  getAllTransactionsAdmin,
  getAllPayoutsAdmin,
  processPayoutAdmin,
  getDashboardAnalytics,
} from "./payment.controller.js";

const ownerRouter = Router();
const adminRouter = Router();

// ── Owner payment routes ───────────────────────────────────────────────────
ownerRouter.post("/payments/process", asyncHandler(createOrderPayment));
ownerRouter.post("/payments/confirm/:transactionId", asyncHandler(confirmPayment));
ownerRouter.post("/payments/refund/:transactionId", asyncHandler(refundPayment));
ownerRouter.get("/payments/transactions/:transactionId", asyncHandler(getTransaction));
ownerRouter.get("/payments/transactions", asyncHandler(listTransactions));

ownerRouter.post("/payments/gateway/config", asyncHandler(saveGatewayConfig));
ownerRouter.get("/payments/gateway/config/:provider", asyncHandler(getGatewayConfig));
ownerRouter.get("/payments/gateway/configs", asyncHandler(listGatewayConfigs));

ownerRouter.get("/payments/analytics", asyncHandler(getDashboardAnalytics));

ownerRouter.post("/payments/payouts", asyncHandler(requestPayout));
ownerRouter.get("/payments/payouts", asyncHandler(listPayouts));

ownerRouter.get("/payments/summary", asyncHandler(getPaymentSummary));

// ── Admin payment routes ────────────────────────────────────────────────────
adminRouter.get("/payments/transactions", asyncHandler(getAllTransactionsAdmin));
adminRouter.get("/payments/payouts", asyncHandler(getAllPayoutsAdmin));
adminRouter.post("/payments/payouts/:payoutId/process", asyncHandler(processPayoutAdmin));

export { ownerRouter, adminRouter };
