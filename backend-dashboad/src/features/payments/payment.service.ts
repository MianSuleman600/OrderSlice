import { PaymentRepository } from "./payment.repository.js";
import { encrypt, decrypt, safeDecrypt } from "./encryption.service.js";
import { GatewayAdapterRegistry, resolveCredentials, checkShopGatewayAvailability } from "./gateway.adapter.js";
import { AppError } from "../../utils/AppError.js";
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

  async getDecryptedGatewayConfig(shopId: string, provider: PaymentGatewayProvider) {
    const config = await PaymentRepository.getGatewayConfig(shopId, provider);
    if (!config) return null;

    return {
      ...config,
      apiKey: safeDecrypt(config.encryptedApiKey),
      secretKey: safeDecrypt(config.encryptedSecretKey),
      merchantId: safeDecrypt(config.encryptedMerchantId),
      webhookSecret: safeDecrypt(config.encryptedWebhookSecret),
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

    const sep = returnUrl.includes("?") ? "&" : "?";
    const callbackReturnUrl = `${returnUrl}${sep}txnRef=${transaction.id}`;

    try {
      const adapter = GatewayAdapterRegistry.get(provider);

      const result = await adapter.initiatePayment(
        {
          amount,
          orderRef: orderId,
          description: `Order ${orderId.slice(0, 8)}`,
          returnUrl: callbackReturnUrl,
          customerEmail,
          customerMobile,
          customerName,
        },
        credentials,
      );

      if (result.redirectUrl) {
        // Hosted checkout flow — mark pending, frontend will redirect
        await PaymentRepository.updateTransaction(transaction.id, {
          transactionId: result.gatewayTxnId,
          gatewayResponse: result.rawResponse as any,
        });

        return {
          transactionId: transaction.id,
          gatewayTxnId: result.gatewayTxnId,
          redirectUrl: result.redirectUrl,
        };
      }

      // Synchronous flow (e.g. JazzCash Mobile Account API) — payment already completed
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "succeeded",
        processedAt: new Date(),
        transactionId: result.gatewayTxnId,
        gatewayResponse: result.rawResponse as any,
      });

      return {
        transactionId: transaction.id,
        gatewayTxnId: result.gatewayTxnId,
      };
    } catch (error) {
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "failed",
        errorMessage: error instanceof AppError ? error.message : "Payment processing failed",
      });
      throw error;
    }
  }

  async confirmPayment(transactionId: string, providerData?: Record<string, string>) {
    const transaction = await PaymentRepository.getTransaction(transactionId);
    if (!transaction) throw new AppError("Transaction not found", 404);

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
          return PaymentRepository.getTransaction(transaction.id);
        }

        await PaymentRepository.updateTransaction(transaction.id, {
          status: "succeeded",
          processedAt: new Date(),
          gatewayResponse: (providerData ?? statusResult.gatewayData) as any,
        });
        return PaymentRepository.getTransaction(transaction.id);
      }

      await PaymentRepository.updateTransaction(transaction.id, {
        status: "succeeded",
        processedAt: new Date(),
        gatewayResponse: providerData as any,
      });
    } catch (error) {
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "failed",
        errorMessage: error instanceof Error ? error.message : "Confirmation failed",
      });
      throw error;
    }

    return PaymentRepository.getTransaction(transaction.id);
  }

  async refundPayment(transactionId: string, amount?: number) {
    const transaction = await PaymentRepository.getTransaction(transactionId);
    if (!transaction) throw new AppError("Transaction not found", 404);
    if (transaction.status !== "succeeded") throw new AppError("Only succeeded payments can be refunded", 400);

    if (amount && (amount <= 0 || amount > Number(transaction.amount))) {
      throw new AppError("Invalid refund amount", 400, "INVALID_REFUND_AMOUNT");
    }

    throw new AppError("Refunds not supported", 400);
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

    return PaymentRepository.createPayoutRequest({ shopId, ...data });
  }

  async processPayout(payoutId: string) {
    const payout = await PaymentRepository.updatePayout(payoutId, {
      status: "processing",
    });

    try {
      await PaymentRepository.updatePayout(payoutId, {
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
