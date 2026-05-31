import { PaymentRepository } from "./payment.repository.js";
import { encrypt, decrypt } from "./encryption.service.js";
import * as jazzcashService from "./jazzcash.service.js";
import * as easypaisaService from "./easypaisa.service.js";
import { AppError } from "../../utils/AppError.js";

export class PaymentService {
  async saveGatewayConfig(shopId: string, provider: "jazzcash" | "easypaisa", credentials: {
    apiKey?: string;
    secretKey?: string;
    merchantId?: string;
    isTestMode?: boolean;
  }) {
    const data: Record<string, unknown> = {
      provider,
      isActive: true,
      isTestMode: credentials.isTestMode ?? true,
    };

    if (credentials.apiKey) data.encryptedApiKey = encrypt(credentials.apiKey);
    if (credentials.secretKey) data.encryptedSecretKey = encrypt(credentials.secretKey);
    if (credentials.merchantId) data.encryptedMerchantId = encrypt(credentials.merchantId);

    return PaymentRepository.upsertGatewayConfig(shopId, data as any);
  }

  async getDecryptedGatewayConfig(shopId: string, provider: "jazzcash" | "easypaisa") {
    const config = await PaymentRepository.getGatewayConfig(shopId, provider);
    if (!config) return null;

    return {
      ...config,
      apiKey: config.encryptedApiKey ? decrypt(config.encryptedApiKey) : null,
      secretKey: config.encryptedSecretKey ? decrypt(config.encryptedSecretKey) : null,
      merchantId: config.encryptedMerchantId ? decrypt(config.encryptedMerchantId) : null,
    };
  }

  async processOrderPayment(params: {
    shopId: string;
    orderId: string;
    customerId?: string;
    amount: number;
    provider: "jazzcash" | "easypaisa";
    returnUrl: string;
    customerEmail?: string;
    customerMobile?: string;
    customerName?: string;
  }) {
    const { shopId, orderId, amount, provider, returnUrl, customerEmail, customerMobile, customerName } = params;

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
      switch (provider) {
        case "jazzcash": {
          const result = await jazzcashService.initiatePayment({
            amount,
            billReference: orderId,
            description: `Order ${orderId.slice(0, 8)}`,
            returnUrl: callbackReturnUrl,
            customerEmail,
            customerMobile,
          });
          await PaymentRepository.updateTransaction(transaction.id, {
            transactionId: result.txnRefNo,
            gatewayResponse: result.response as any,
          });
          return { transactionId: transaction.id, gatewayTxnId: result.txnRefNo, redirectUrl: result.response.pp_RedirectURL };
        }

        case "easypaisa": {
          const result = await easypaisaService.initiatePayment({
            amount,
            orderRef: orderId,
            description: `Order ${orderId.slice(0, 8)}`,
            returnUrl: callbackReturnUrl,
            cancelUrl: callbackReturnUrl,
            customerName,
            customerEmail,
            customerMobile,
          });
          await PaymentRepository.updateTransaction(transaction.id, {
            transactionId: result.orderRef,
            gatewayResponse: result.response as any,
          });
          return { transactionId: transaction.id, gatewayTxnId: result.orderRef, redirectUrl: result.response.paymentUrl };
        }

        default:
          throw new AppError("Unsupported payment provider", 400);
      }
    } catch (error) {
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "failed",
        errorMessage: error instanceof Error ? error.message : "Payment processing failed",
      });
      throw error;
    }
  }

  async confirmPayment(transactionId: string, providerData?: Record<string, string>) {
    const transaction = await PaymentRepository.getTransaction(transactionId);
    if (!transaction) throw new AppError("Transaction not found", 404);

    try {
      switch (transaction.provider) {
        case "jazzcash": {
          if (providerData?.pp_ResponseCode === "000") {
            const isValid = await jazzcashService.verifyPayment(
              transaction.transactionId!,
              providerData.pp_ResponseCode,
              providerData.pp_SecureHash ?? "",
            );
            if (isValid) {
              await PaymentRepository.updateTransaction(transaction.id, {
                status: "succeeded",
                processedAt: new Date(),
                gatewayResponse: providerData as any,
              });
            } else {
              await PaymentRepository.updateTransaction(transaction.id, {
                status: "failed",
                errorMessage: "Invalid payment signature",
              });
            }
          } else {
            await PaymentRepository.updateTransaction(transaction.id, {
              status: "failed",
              errorMessage: providerData?.pp_ResponseMessage ?? "Payment failed",
            });
          }
          break;
        }

        case "easypaisa": {
          const epStatus = providerData?.status ?? providerData?.result;
          if (epStatus === "OK" || epStatus === "success") {
            await PaymentRepository.updateTransaction(transaction.id, {
              status: "succeeded",
              processedAt: new Date(),
              gatewayResponse: providerData as any,
            });
          } else {
            await PaymentRepository.updateTransaction(transaction.id, {
              status: "failed",
              errorMessage: providerData?.error ?? "Payment failed",
            });
          }
          break;
        }
      }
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

}

export default new PaymentService();
