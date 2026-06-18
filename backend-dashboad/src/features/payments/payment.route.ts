import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  createOrderPayment,
  confirmPayment,
  refundPayment,
  updateRefundStatus,
  listRefunds,
  getTransaction,
  listTransactions,
  saveGatewayConfig,
  getGatewayConfig,
  deleteGatewayConfig,
  listGatewayConfigs,
  getGatewayAvailability,
  requestPayout,
  listPayouts,
  getPaymentSummary,
  getAllTransactionsAdmin,
  getAllPayoutsAdmin,
  processPayoutAdmin,
  approvePayoutAdmin,
  rejectPayoutAdmin,
  batchApprovePayoutsAdmin,
  getPayoutDashboardAdmin,
  getDashboardAnalytics,
  getPlatformSettingsAdmin,
  savePlatformSettingsAdmin,
  getRevenueBreakdown,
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
ownerRouter.delete("/payments/gateway/config/:provider", asyncHandler(deleteGatewayConfig));
ownerRouter.get("/payments/gateway/configs", asyncHandler(listGatewayConfigs));
ownerRouter.get("/payments/gateway/availability", asyncHandler(getGatewayAvailability));

ownerRouter.get("/payments/analytics", asyncHandler(getDashboardAnalytics));

ownerRouter.post("/payments/payouts", asyncHandler(requestPayout));
ownerRouter.get("/payments/payouts", asyncHandler(listPayouts));

ownerRouter.get("/payments/summary", asyncHandler(getPaymentSummary));
ownerRouter.get("/payments/revenue-breakdown", asyncHandler(getRevenueBreakdown));

// ── Admin payment routes ────────────────────────────────────────────────────
adminRouter.get("/payments/transactions",                    asyncHandler(getAllTransactionsAdmin));

// Payout dashboard — enriched list with shop balance context
adminRouter.get("/payments/payouts/dashboard",              asyncHandler(getPayoutDashboardAdmin));
adminRouter.get("/payments/payouts",                         asyncHandler(getAllPayoutsAdmin));

// Single payout actions
adminRouter.post("/payments/payouts/:payoutId/approve",     asyncHandler(approvePayoutAdmin));
adminRouter.post("/payments/payouts/:payoutId/reject",      asyncHandler(rejectPayoutAdmin));
adminRouter.post("/payments/payouts/:payoutId/process",     asyncHandler(processPayoutAdmin)); // legacy alias

// Batch approve (one bank run → many payouts)
adminRouter.post("/payments/payouts/batch-approve",         asyncHandler(batchApprovePayoutsAdmin));

// Platform-level gateway settings
adminRouter.get("/payments/platform-settings",  asyncHandler(getPlatformSettingsAdmin));
adminRouter.put("/payments/platform-settings",  asyncHandler(savePlatformSettingsAdmin));

// Refund management — admin can view all refunds and update status after
// manually processing them via the JazzCash/EasyPaisa merchant portal.
adminRouter.get("/payments/refunds",                         asyncHandler(listRefunds));
adminRouter.patch("/payments/refunds/:refundId/status",      asyncHandler(updateRefundStatus));

export { ownerRouter, adminRouter };
