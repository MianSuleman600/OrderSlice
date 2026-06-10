import { decrypt } from "./encryption.service.js";
import { AppError } from "../../utils/AppError.js";
import { PaymentRepository } from "./payment.repository.js";
import { env } from "../../config/env.js";
import type { PaymentGatewayProvider } from "../../../generated/prisma/client.js";

/**
 * Decrypted gateway credentials. The four secret slots map per provider:
 *
 *  JazzCash (hosted "Page Redirection"):
 *    merchantId    → pp_MerchantID
 *    secretKey     → pp_Password      (sent in the form; not the hashing secret)
 *    apiKey        → Integrity Salt   (HMAC-SHA256 key for pp_SecureHash; never transmitted)
 *
 *  EasyPaisa ("Easypay" hosted checkout):
 *    merchantId    → storeId
 *    secretKey     → Hash Key         (AES-128-ECB key for merchantHashedReq; 16 bytes)
 *    webhookSecret → optional IPN secret (S2S "transaction_status" webhook)
 */
export interface DecryptedCredentials {
  merchantId: string;
  secretKey: string;
  apiUrl: string;
  apiKey?: string;
  webhookSecret?: string;
  isTestMode: boolean;
}

export interface InitiateParams {
  amount: number;
  orderRef: string;
  description: string;
  returnUrl: string;
  frontendReturnUrl?: string;
  customerEmail?: string;
  customerMobile?: string;
  customerName?: string;
}

export interface InitiateResult {
  gatewayTxnId: string;
  /** GET-redirect hosted checkout (browser navigates here). */
  redirectUrl?: string;
  /**
   * Form-POST hosted checkout (JazzCash/EasyPaisa): the browser must auto-submit
   * an HTML form with these hidden fields to `url`. Preferred for both PK gateways.
   */
  formPost?: { url: string; fields: Record<string, string> };
  rawResponse: Record<string, unknown>;
}

export interface StatusResult {
  isSettled: boolean;
  status: string;
  gatewayData: Record<string, unknown>;
}

export interface VerifyParams {
  gatewayTxnId: string;
  rawData: Record<string, string>;
  /** Exact raw request body bytes (string) — required for HMAC verification. */
  rawBody?: string;
  /** Signature supplied by the gateway (e.g. X-Signature header). */
  signature?: string;
}

export interface PaymentGatewayAdapter {
  initiatePayment(params: InitiateParams, credentials: DecryptedCredentials): Promise<InitiateResult>;
  verifyPayment(params: VerifyParams, credentials: DecryptedCredentials): Promise<boolean>;
  checkStatus(gatewayTxnId: string, credentials: DecryptedCredentials): Promise<StatusResult>;
}

export class GatewayAdapterRegistry {
  private static adapters = new Map<PaymentGatewayProvider, PaymentGatewayAdapter>();

  static register(provider: PaymentGatewayProvider, adapter: PaymentGatewayAdapter): void {
    this.adapters.set(provider, adapter);
  }

  static get(provider: PaymentGatewayProvider): PaymentGatewayAdapter {
    const adapter = this.adapters.get(provider);
    if (!adapter) {
      throw new AppError(`No adapter registered for provider: ${provider}`, 500, "ADAPTER_NOT_FOUND");
    }
    return adapter;
  }
}

export async function resolveCredentials(shopId: string, provider: PaymentGatewayProvider): Promise<DecryptedCredentials> {
  const config = await PaymentRepository.getGatewayConfig(shopId, provider);
  if (!config) {
    throw new AppError(
      `Payment gateway "${provider}" is not configured for this shop. Please configure it in Payment Settings.`,
      400,
      "GATEWAY_NOT_CONFIGURED",
    );
  }
  if (!config.isActive) {
    throw new AppError(
      `Payment gateway "${provider}" is deactivated for this shop. Please activate it in Payment Settings.`,
      400,
      "GATEWAY_INACTIVE",
    );
  }

  const merchantId = config.encryptedMerchantId ? decrypt(config.encryptedMerchantId) : null;
  const secretKey = config.encryptedSecretKey ? decrypt(config.encryptedSecretKey) : null;
  const apiKey = config.encryptedApiKey ? decrypt(config.encryptedApiKey) : null;
  const webhookSecret = config.encryptedWebhookSecret ? decrypt(config.encryptedWebhookSecret) : null;

  if (!merchantId || !secretKey) {
    throw new AppError(
      `Incomplete credentials for "${provider}". Please update your gateway configuration.`,
      400,
      "INCOMPLETE_CREDENTIALS",
    );
  }

  return {
    merchantId: merchantId!,
    secretKey: secretKey!,
    apiKey: apiKey ?? undefined,
    webhookSecret: webhookSecret ?? undefined,
    apiUrl: getDefaultApiUrl(provider, config.isTestMode),
    isTestMode: config.isTestMode,
  };
}

function getDefaultApiUrl(provider: PaymentGatewayProvider, isTestMode: boolean): string {
  if (provider === "jazzcash") {
    return isTestMode ? env.payment.jazzcash.sandboxApiUrl : env.payment.jazzcash.prodApiUrl;
  }
  if (provider === "easypaisa") {
    return isTestMode ? env.payment.easypaisa.sandboxApiUrl : env.payment.easypaisa.prodApiUrl;
  }
  return "";
}

export async function checkShopGatewayAvailability(shopId: string, provider: PaymentGatewayProvider): Promise<boolean> {
  try {
    await resolveCredentials(shopId, provider);
    return true;
  } catch {
    return false;
  }
}
