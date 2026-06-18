import { PaymentRepository } from "./payment.repository.js";
import { encrypt, decrypt, safeDecrypt } from "./encryption.service.js";
import { GatewayAdapterRegistry, resolveCredentials, checkShopGatewayAvailability } from "./gateway.adapter.js";
import { AppError } from "../../utils/AppError.js";
import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import type { PaymentGatewayProvider } from "../../../generated/prisma/client.js";

export class PaymentService {
  async saveGatewayConfig(
    shopId: string,
    provider: PaymentGatewayProvider,
    credentials: {
      apiKey?: string;
      secretKey?: string;
      merchantId?: string;
      isTestMode?: boolean;
      webhookSecret?: string;
    },
  ) {
    const data: Record<string, unknown> = {
      provider,
      isActive: true,
      isTestMode: credentials.isTestMode ?? true,
    };

    if (credentials.apiKey) data.encryptedApiKey = encrypt(credentials.apiKey);
    if (credentials.secretKey) data.encryptedSecretKey = encrypt(credentials.secretKey);
    if (credentials.merchantId) data.encryptedMerchantId = encrypt(credentials.merchantId);
    if (credentials.webhookSecret) data.encryptedWebhookSecret = encrypt(credentials.webhookSecret);

    return PaymentRepository.upsertGatewayConfig(shopId, data as any);
  }

  /**
   * Returns gateway config metadata for the dashboard WITHOUT exposing plaintext
   * secrets. Only non-sensitive fields + boolean "has this credential" flags are
   * returned so the UI can render status ("•••• stored") without ever shipping
   * the decrypted key to the browser.
   */
  async getDecryptedGatewayConfig(shopId: string, provider: PaymentGatewayProvider) {
    const config = await PaymentRepository.getGatewayConfig(shopId, provider);
    if (!config) return null;

    const merchantId = safeDecrypt(config.encryptedMerchantId);
    return {
      id: config.id,
      provider: config.provider,
      isActive: config.isActive,
      isTestMode: config.isTestMode,
      createdAt: config.createdAt,
      updatedAt: config.updatedAt,
      // Merchant ID is not secret (it's sent in cleartext request headers),
      // so it's safe to surface for display.
      merchantId,
      // Never return secrets — only whether they are configured.
      hasApiKey: Boolean(config.encryptedApiKey),
      hasSecretKey: Boolean(config.encryptedSecretKey),
      hasWebhookSecret: Boolean(config.encryptedWebhookSecret),
    };
  }

  async disconnectGateway(shopId: string, provider: PaymentGatewayProvider) {
    const config = await PaymentRepository.getGatewayConfig(shopId, provider);
    if (!config) {
      throw new AppError(`No configuration found for ${provider}`, 404, "GATEWAY_NOT_FOUND");
    }
    return PaymentRepository.deleteGatewayConfig(shopId, provider);
  }

  async processOrderPayment(params: {
    shopId: string;
    orderId: string;
    customerId?: string;
    amount: number;
    provider: PaymentGatewayProvider;
    returnUrl: string;
    customerEmail?: string;
    customerMobile?: string;
    customerName?: string;
  }) {
    const { shopId, orderId, amount, provider, returnUrl, customerEmail, customerMobile, customerName } = params;

    if (amount <= 0) {
      throw new AppError("Invalid payment amount", 400, "INVALID_AMOUNT");
    }

    // ── Tenant + amount integrity ─────────────────────────────────────────────
    // The order MUST belong to this shop (prevents an owner from initiating a
    // payment that references another shop's order) and the charged amount MUST
    // equal the server-side order total (prevents a client-supplied `amount`
    // from under/over-charging). Both the owner POS path and the customer path
    // funnel through here, so this is the single authoritative guard.
    const order = await prisma.order.findFirst({
      where: { id: orderId, shopId },
      select: { totalAmount: true },
    });
    if (!order) {
      throw new AppError("Order not found for this shop", 404, "ORDER_NOT_FOUND");
    }
    const orderTotal = Number(order.totalAmount);
    // Compare to 2-decimal precision to absorb float representation noise.
    if (Math.abs(Math.round(amount * 100) - Math.round(orderTotal * 100)) > 0) {
      throw new AppError(
        `Payment amount (Rs ${amount.toFixed(2)}) does not match the order total (Rs ${orderTotal.toFixed(2)}).`,
        400,
        "AMOUNT_MISMATCH",
      );
    }

    const credentials = await resolveCredentials(shopId, provider);

    const transaction = await PaymentRepository.createTransaction({
      shopId,
      orderId,
      customerId: params.customerId,
      provider,
      amount,
      status: "pending",
      metadata: { orderId },
    });

    // We send the exact backend URL as the gateway's return target (so it matches
    // the registered Return URL strictly without query params).
    const gatewayReturnUrl = `${env.publicApiUrl}/api/v1/payments/return/${provider}`;
    const sep = returnUrl.includes("?") ? "&" : "?";
    const frontendReturnUrl = `${returnUrl}${sep}txnRef=${transaction.id}`;

    try {
      const adapter = GatewayAdapterRegistry.get(provider);

      const result = await adapter.initiatePayment(
        {
          amount,
          orderRef: orderId,
          description: `Order ${orderId.slice(0, 8)}`,
          returnUrl: gatewayReturnUrl,
          frontendReturnUrl,
          customerEmail,
          customerMobile,
          customerName,
        },
        credentials,
      );

      if (result.formPost || result.redirectUrl) {
        // Hosted checkout — mark pending; the frontend auto-submits the form
        // (formPost) or navigates (redirectUrl) to the gateway's hosted page.
        await PaymentRepository.updateTransaction(transaction.id, {
          transactionId: result.gatewayTxnId,
          gatewayResponse: result.rawResponse as any,
        });

        return {
          transactionId: transaction.id,
          gatewayTxnId: result.gatewayTxnId,
          redirectUrl: result.redirectUrl,
          formPost: result.formPost,
        };
      }

      // Synchronous flow (e.g. JazzCash Mobile Account API) — payment already completed
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "succeeded",
        processedAt: new Date(),
        transactionId: result.gatewayTxnId,
        gatewayResponse: result.rawResponse as any,
      });
      await this.syncOrderPaymentStatus(transaction.orderId, "paid");

      return {
        transactionId: transaction.id,
        gatewayTxnId: result.gatewayTxnId,
      };
    } catch (error) {
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "failed",
        errorMessage: error instanceof AppError ? error.message : "Payment processing failed",
      });
      await this.syncOrderPaymentStatus(transaction.orderId, "failed");
      throw error;
    }
  }

  async confirmPayment(
    transactionId: string,
    providerData?: Record<string, string>,
    scope?: { shopId?: string; customerId?: string },
  ) {
    const transaction = await PaymentRepository.getTransaction(transactionId);
    if (!transaction) throw new AppError("Transaction not found", 404);
    // Ownership guard: an owner may only confirm their own shop's transaction,
    // and a customer may only confirm their own transaction.
    if (scope?.shopId && transaction.shopId !== scope.shopId) {
      throw new AppError("Transaction not found", 404);
    }
    if (scope?.customerId && transaction.customerId !== scope.customerId) {
      throw new AppError("Transaction not found", 404);
    }

    if (transaction.status === "succeeded") {
      return transaction;
    }

    if (transaction.status === "failed") {
      throw new AppError("Transaction has already failed", 400, "TX_ALREADY_FAILED");
    }

    try {
      const adapter = GatewayAdapterRegistry.get(transaction.provider);
      const credentials = await resolveCredentials(transaction.shopId, transaction.provider);

      const isLocallyVerified = await adapter.verifyPayment(
        {
          gatewayTxnId: transaction.transactionId!,
          rawData: providerData ?? {},
        },
        credentials,
      );

      if (!isLocallyVerified) {
        const statusResult = await adapter.checkStatus(transaction.transactionId!, credentials);
        if (!statusResult.isSettled) {
          await PaymentRepository.updateTransaction(transaction.id, {
            status: "failed",
            errorMessage: "Payment verification failed: signature mismatch",
            gatewayResponse: providerData as any,
          });
          await this.syncOrderPaymentStatus(transaction.orderId, "failed");
          return PaymentRepository.getTransaction(transaction.id);
        }

        await PaymentRepository.updateTransaction(transaction.id, {
          status: "succeeded",
          processedAt: new Date(),
          gatewayResponse: (providerData ?? statusResult.gatewayData) as any,
        });
        await this.syncOrderPaymentStatus(transaction.orderId, "paid");
        return PaymentRepository.getTransaction(transaction.id);
      }

      await PaymentRepository.updateTransaction(transaction.id, {
        status: "succeeded",
        processedAt: new Date(),
        gatewayResponse: providerData as any,
      });
      await this.syncOrderPaymentStatus(transaction.orderId, "paid");
    } catch (error) {
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "failed",
        errorMessage: error instanceof Error ? error.message : "Confirmation failed",
      });
      await this.syncOrderPaymentStatus(transaction.orderId, "failed");
      throw error;
    }

    return PaymentRepository.getTransaction(transaction.id);
  }

  /**
   * Keeps an Order's paymentStatus in sync with its payment transaction.
   * The kitchen lifecycle (order.status) is intentionally left untouched.
   * Idempotent: re-marking a paid order as paid is a no-op, and a "failed"
   * transition never clobbers an order that is already "paid".
   */
  private async syncOrderPaymentStatus(
    orderId: string | null | undefined,
    paymentStatus: "paid" | "failed" | "refunded",
  ) {
    if (!orderId) return;

    if (paymentStatus === "failed") {
      // Never downgrade an already-paid order.
      await prisma.order.updateMany({
        where: { id: orderId, NOT: { paymentStatus: "paid" } },
        data: { paymentStatus: "failed" },
      });
      return;
    }

    await prisma.order.updateMany({
      where: { id: orderId },
      data: { paymentStatus },
    });
  }

  async refundPayment(
    transactionId: string,
    amount?: number,
    shopId?: string,
    reason = "Customer refund request",
  ) {
    const transaction = await PaymentRepository.getTransaction(transactionId);
    if (!transaction) throw new AppError("Transaction not found", 404);
    if (shopId && transaction.shopId !== shopId) {
      throw new AppError("Transaction not found", 404);
    }

    if (transaction.status !== "succeeded" && transaction.status !== "partially_refunded") {
      throw new AppError("Only succeeded payments can be refunded", 400, "NOT_REFUNDABLE");
    }

    const txnAmount   = Number(transaction.amount);
    const alreadyRefunded = Number(transaction.refundedAmount ?? 0);
    const maxRefund   = txnAmount - alreadyRefunded;

    if (maxRefund <= 0) {
      throw new AppError("Transaction has already been fully refunded", 400, "ALREADY_REFUNDED");
    }

    const refundAmount = amount ?? maxRefund;

    if (refundAmount <= 0 || refundAmount > maxRefund) {
      throw new AppError(
        `Refund amount must be between 0.01 and ${maxRefund} PKR (already refunded: ${alreadyRefunded})`,
        400,
        "INVALID_REFUND_AMOUNT",
      );
    }

    const newRefundedTotal = alreadyRefunded + refundAmount;
    const isFullRefund     = Math.abs(newRefundedTotal - txnAmount) < 0.01;

    // Record the refund and update the transaction atomically.
    const [refund] = await prisma.$transaction([
      prisma.refund.create({
        data: {
          transactionId,
          shopId: transaction.shopId,
          orderId: transaction.orderId ?? undefined,
          amount:  refundAmount,
          reason,
          // JazzCash / EasyPaisa hosted-page flows don't expose a programmatic
          // refund API — refunds must be processed manually through the merchant
          // portal. We record the intent here so admin can track and reconcile.
          status: "requested",
        },
      }),
      prisma.paymentTransaction.update({
        where: { id: transactionId },
        data:  {
          refundedAmount: newRefundedTotal,
          status:         isFullRefund ? "refunded" : "partially_refunded",
        },
      }),
    ]);

    // If the order is fully refunded, update its payment status.
    if (isFullRefund && transaction.orderId) {
      await prisma.order.updateMany({
        where: { id: transaction.orderId },
        data:  { paymentStatus: "refunded" },
      });
    }

    return {
      refundId:      refund.id,
      transactionId,
      refundAmount,
      totalRefunded: newRefundedTotal,
      remaining:     txnAmount - newRefundedTotal,
      status:        refund.status,
      message:
        "Refund recorded. For JazzCash/EasyPaisa, please also process this refund manually via your merchant portal and update the refund status.",
    };
  }

  /**
   * Computes a shop's withdrawable balance from succeeded revenue minus refunds
   * minus payouts that are completed OR still in-flight (pending/processing).
   * Single source of truth shared by the summary endpoint and payout validation.
   */
  async getAvailableBalance(shopId: string): Promise<number> {
    const [transactions, payouts, paidOrders] = await Promise.all([
      PaymentRepository.listTransactions(shopId).then((r) => r.items),
      PaymentRepository.listPayouts(shopId).then((r) => r.items),
      // Only online paid orders — COD commission is not collected
      prisma.order.findMany({
        where: { shopId, paymentStatus: "paid" },
        select: { platformFee: true },
      }),
    ]);

    const totalRevenue = transactions
      .filter((t) => t.status === "succeeded")
      .reduce((sum, t) => sum + Number(t.amount), 0);
    const totalRefunded = transactions
      .filter((t) => t.status === "refunded" || t.status === "partially_refunded")
      .reduce((sum, t) => sum + Number(t.refundedAmount ?? 0), 0);
    // Platform commission deducted from shop's withdrawable balance.
    const totalPlatformCommission = paidOrders
      .reduce((sum, o) => sum + Number(o.platformFee), 0);
    // Reserve funds for payouts that are completed AND those already in-flight,
    // otherwise two concurrent requests could each pass the balance check.
    const reservedPayouts = payouts
      .filter((p) => p.status === "completed" || p.status === "pending" || p.status === "processing")
      .reduce((sum, p) => sum + Number(p.amount), 0);

    return Number((totalRevenue - totalRefunded - totalPlatformCommission - reservedPayouts).toFixed(2));
  }

  async requestPayout(shopId: string, data: {
    amount: number;
    bankAccountName: string;
    bankName: string;
    bankAccountNumber: string;
    bankCode?: string;
    notes?: string;
  }) {
    if (data.amount <= 0) {
      throw new AppError("Payout amount must be greater than 0", 400, "INVALID_PAYOUT_AMOUNT");
    }

    // Enforce platform minimum payout threshold (default Rs 1000).
    const platformSettings = await PaymentRepository.getPlatformSettings();
    const minPayout = Number(platformSettings?.payoutThreshold ?? 1000);
    if (data.amount < minPayout) {
      throw new AppError(
        `Minimum payout amount is Rs ${minPayout.toFixed(2)}. Requested: Rs ${data.amount.toFixed(2)}.`,
        400,
        "BELOW_PAYOUT_THRESHOLD",
      );
    }

    // Server-side balance enforcement — never trust a client-side cap.
    const available = await this.getAvailableBalance(shopId);
    if (data.amount > available) {
      throw new AppError(
        `Payout amount (Rs ${data.amount.toFixed(2)}) exceeds available balance (Rs ${available.toFixed(2)})`,
        400,
        "INSUFFICIENT_BALANCE",
      );
    }

    return PaymentRepository.createPayoutRequest({ shopId, ...data });
  }

  /**
   * Admin approves a payout. Optional approvedAmount overrides the requested
   * amount (e.g. admin adjusts for a partial payment or deduction).
   * processorRef = the actual bank transfer reference (TXN number).
   */
  async approvePayout(
    payoutId: string,
    options: { approvedAmount?: number; processorRef: string; notes?: string },
  ) {
    const payout = await prisma.payoutRequest.findUnique({ where: { id: payoutId } });
    if (!payout) throw new AppError("Payout not found", 404, "PAYOUT_NOT_FOUND");
    if (payout.status !== "pending") {
      throw new AppError(
        `Cannot approve a payout with status "${payout.status}". Only pending payouts can be approved.`,
        409,
        "PAYOUT_NOT_PENDING",
      );
    }

    // Validate override amount — must be positive and ≤ requested.
    const finalAmount = options.approvedAmount ?? Number(payout.amount);
    if (finalAmount <= 0) throw new AppError("Approved amount must be positive", 400);
    if (finalAmount > Number(payout.amount)) {
      throw new AppError(
        `Approved amount (Rs ${finalAmount}) cannot exceed requested amount (Rs ${Number(payout.amount)}).`,
        400,
        "OVERRIDE_EXCEEDS_REQUEST",
      );
    }

    // Atomic claim: only one admin wins if two click simultaneously.
    const claimed = await prisma.payoutRequest.updateMany({
      where: { id: payoutId, status: "pending" },
      data:  { status: "processing", updatedAt: new Date() },
    });
    if (claimed.count === 0) throw new AppError("Payout was already claimed by another admin", 409);

    const noteLines: string[] = [];
    if (options.approvedAmount && options.approvedAmount !== Number(payout.amount)) {
      noteLines.push(`Amount adjusted from Rs ${Number(payout.amount)} to Rs ${finalAmount} by admin.`);
    }
    if (options.notes) noteLines.push(options.notes);

    return PaymentRepository.updatePayout(payoutId, {
      status: "completed",
      processedAt: new Date(),
      processorRef: options.processorRef,
      amount: finalAmount,
      notes: noteLines.join(" ") || undefined,
    });
  }

  /** Admin rejects a payout — shop can request again after fixing the issue. */
  async rejectPayout(payoutId: string, reason: string) {
    // Atomic claim: same updateMany pattern as approvePayout so two concurrent
    // admin clicks cannot both succeed (TOCTOU-safe).
    const claimed = await prisma.payoutRequest.updateMany({
      where: { id: payoutId, status: "pending" },
      data:  { status: "cancelled", notes: reason, updatedAt: new Date() },
    });

    if (claimed.count === 0) {
      // Either the payout doesn't exist or it was already processed.
      const payout = await prisma.payoutRequest.findUnique({ where: { id: payoutId } });
      if (!payout) throw new AppError("Payout not found", 404, "PAYOUT_NOT_FOUND");
      throw new AppError(
        `Cannot reject a payout with status "${payout.status}".`,
        409,
        "PAYOUT_NOT_PENDING",
      );
    }

    return prisma.payoutRequest.findUniqueOrThrow({ where: { id: payoutId } });
  }

  /**
   * Batch approve multiple pending payouts in one admin action.
   * Each payout uses the same processorRef prefix + index (e.g. BATCH-20260613-1, -2…).
   * Returns { succeeded, failed } counts with per-id errors.
   */
  async batchApprovePayout(
    payoutIds: string[],
    processorRefPrefix: string,
  ): Promise<{ succeeded: string[]; failed: Array<{ id: string; error: string }> }> {
    const succeeded: string[] = [];
    const failed: Array<{ id: string; error: string }> = [];

    for (let i = 0; i < payoutIds.length; i++) {
      const id = payoutIds[i]!;
      try {
        await this.approvePayout(id, {
          processorRef: `${processorRefPrefix}-${i + 1}`,
        });
        succeeded.push(id);
      } catch (err) {
        failed.push({ id, error: err instanceof Error ? err.message : "Unknown error" });
      }
    }

    return { succeeded, failed };
  }

  /**
   * Admin dashboard: every shop with a pending payout request, enriched with
   * their current available balance so the admin can see context at a glance.
   */
  async getAdminPayoutDashboard(options?: { status?: string; limit?: number; offset?: number }) {
    return PaymentRepository.listPayoutsWithShopDetails(options);
  }

  /** Legacy — kept so existing calls don't break; internally delegates to approvePayout. */
  async processPayout(payoutId: string) {
    return this.approvePayout(payoutId, {
      processorRef: `MANUAL-${payoutId.slice(0, 8)}`,
    });
  }

  async getTransactionHistory(shopId: string, options?: { status?: string; provider?: string; limit?: number; offset?: number }) {
    return PaymentRepository.listTransactions(shopId, options as any);
  }

  async getAllTransactions(options?: { status?: string; limit?: number; offset?: number }) {
    return PaymentRepository.listAllTransactions(options as any);
  }

  async getPayoutHistory(shopId?: string, options?: { limit?: number; offset?: number }) {
    return PaymentRepository.listPayouts(shopId, options);
  }

  async getGatewayAvailability(shopId: string): Promise<Array<{ provider: string; available: boolean }>> {
    const providers: PaymentGatewayProvider[] = ["jazzcash", "easypaisa"];
    const results = await Promise.allSettled(
      providers.map(async (provider) => {
        const available = await checkShopGatewayAvailability(shopId, provider);
        return { provider, available };
      }),
    );
    return results.map((r) =>
      r.status === "fulfilled" ? r.value : { provider: "unknown", available: false },
    );
  }
}

export default new PaymentService();
