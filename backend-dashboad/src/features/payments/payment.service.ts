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

    // The gateway sends the customer's browser to the backend browser-return URL,
    // which processes the gateway's POST/GET result, verifies + settles the payment,
    // and redirects the customer's browser back to the frontend returnUrl.
    const gatewayReturnUrl = `${env.publicApiUrl}/api/v1/payments/return/${provider}?txnRef=${transaction.id}&redirect=${encodeURIComponent(returnUrl)}`;

    try {
      const adapter = GatewayAdapterRegistry.get(provider);

      const result = await adapter.initiatePayment(
        {
          amount,
          orderRef: orderId,
          description: `Order ${orderId.slice(0, 8)}`,
          returnUrl: gatewayReturnUrl,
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

  async refundPayment(transactionId: string, amount?: number, shopId?: string) {
    const transaction = await PaymentRepository.getTransaction(transactionId);
    if (!transaction) throw new AppError("Transaction not found", 404);
    if (shopId && transaction.shopId !== shopId) {
      throw new AppError("Transaction not found", 404);
    }
    if (transaction.status !== "succeeded") throw new AppError("Only succeeded payments can be refunded", 400);

    if (amount && (amount <= 0 || amount > Number(transaction.amount))) {
      throw new AppError("Invalid refund amount", 400, "INVALID_REFUND_AMOUNT");
    }

    throw new AppError("Refunds not supported", 400);
  }

  /**
   * Computes a shop's withdrawable balance from succeeded revenue minus refunds
   * minus payouts that are completed OR still in-flight (pending/processing).
   * Single source of truth shared by the summary endpoint and payout validation.
   */
  async getAvailableBalance(shopId: string): Promise<number> {
    const [transactions, payouts] = await Promise.all([
      PaymentRepository.listTransactions(shopId),
      PaymentRepository.listPayouts(shopId),
    ]);

    const totalRevenue = transactions
      .filter((t) => t.status === "succeeded")
      .reduce((sum, t) => sum + Number(t.amount), 0);
    const totalRefunded = transactions
      .filter((t) => t.status === "refunded" || t.status === "partially_refunded")
      .reduce((sum, t) => sum + Number(t.refundedAmount ?? 0), 0);
    // Reserve funds for payouts that are completed AND those already in-flight,
    // otherwise two concurrent requests could each pass the balance check.
    const reservedPayouts = payouts
      .filter((p) => p.status === "completed" || p.status === "pending" || p.status === "processing")
      .reduce((sum, p) => sum + Number(p.amount), 0);

    return Number((totalRevenue - totalRefunded - reservedPayouts).toFixed(2));
  }

  async requestPayout(shopId: string, data: {
    amount: number;
    bankAccountName: string;
    bankName: string;
    bankAccountNumber: string;
    bankCode?: string;
    notes?: string;
  }) {
    const configs = await PaymentRepository.listGatewayConfigs(shopId);
    const activeGateway = configs.find((c) => c.isActive);

    if (!activeGateway) {
      throw new AppError("No active payment gateway configured. Please set up a payout method first.", 400);
    }

    if (data.amount <= 0) {
      throw new AppError("Payout amount must be greater than 0", 400, "INVALID_PAYOUT_AMOUNT");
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

  async processPayout(payoutId: string) {
    // Atomic optimistic claim — only a *pending* payout can be moved to
    // processing, and only once. This prevents double-processing from a
    // double-clicked button, a retried request, or two admins acting at once.
    const claimed = await prisma.payoutRequest.updateMany({
      where: { id: payoutId, status: "pending" },
      data:  { status: "processing", updatedAt: new Date() },
    });

    if (claimed.count === 0) {
      const existing = await prisma.payoutRequest.findUnique({ where: { id: payoutId } });
      if (!existing) throw new AppError("Payout not found", 404, "PAYOUT_NOT_FOUND");
      throw new AppError(
        `Payout cannot be processed from status "${existing.status}". Only pending payouts can be processed.`,
        409,
        "PAYOUT_NOT_PENDING",
      );
    }

    try {
      // ⚠ NOTE: no real bank/gateway disbursement is wired in yet. This marks the
      // payout as paid (a manual "mark as paid" workflow). Integrate a real
      // disbursement API here before relying on "completed" to mean money sent.
      return await PaymentRepository.updatePayout(payoutId, {
        status: "completed",
        processedAt: new Date(),
        processorRef: `PAYOUT-${payoutId.slice(0, 8)}`,
      });
    } catch (error) {
      await PaymentRepository.updatePayout(payoutId, {
        status: "failed",
        notes: error instanceof Error ? error.message : "Payout processing failed",
      });
      throw error;
    }
  }

  async getTransactionHistory(shopId: string, options?: { status?: string; limit?: number }) {
    return PaymentRepository.listTransactions(shopId, options as any);
  }

  async getAllTransactions(options?: { status?: string; limit?: number }) {
    return PaymentRepository.listAllTransactions(options as any);
  }

  async getPayoutHistory(shopId?: string) {
    return PaymentRepository.listPayouts(shopId);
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
