import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import { encrypt, generateHMAC, verifyHMAC } from "./encryption.service.js";

interface EasyPaisaInitRequest {
  amount: number;
  orderRef: string;
  description: string;
  returnUrl: string;
  cancelUrl: string;
  customerName?: string;
  customerEmail?: string;
  customerMobile?: string;
}

interface EasyPaisaInitResponse {
  result: string;
  paymentUrl?: string;
  transactionRef?: string;
  error?: string;
}

function getConfig() {
  if (!env.payment.easypaisa.isConfigured) {
    throw new AppError("EasyPaisa is not configured", 503, "GATEWAY_NOT_CONFIGURED");
  }
  return {
    merchantId: env.payment.easypaisa.merchantId!,
    secretKey: env.payment.easypaisa.secretKey!,
    apiUrl: env.payment.easypaisa.apiUrl!,
  };
}

function generateOrderRef(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `EP${ts}${rand}`;
}

export async function initiatePayment(params: EasyPaisaInitRequest) {
  const config = getConfig();
  const orderRef = params.orderRef || generateOrderRef();
  const amountInCents = Math.round(params.amount * 100);

  const payload = {
    merchantId: config.merchantId,
    orderRef,
    amount: amountInCents,
    description: params.description.substring(0, 50),
    returnUrl: params.returnUrl,
    cancelUrl: params.cancelUrl || params.returnUrl,
    customerName: params.customerName || "Customer",
    customerEmail: params.customerEmail || "",
    customerMobile: params.customerMobile || "",
  };

  const signature = generateHMAC(JSON.stringify(payload), config.secretKey);

  const response = await fetch(config.apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Merchant-Id": config.merchantId,
      "X-Signature": signature,
    },
    body: JSON.stringify(payload),
  });

  const data: EasyPaisaInitResponse = await response.json();
  return { orderRef, response: data };
}

export function verifyWebhookSignature(payload: string, signature: string): boolean {
  const config = getConfig();
  return verifyHMAC(payload, signature, config.secretKey);
}

export async function checkPaymentStatus(orderRef: string) {
  const config = getConfig();
  const payload = JSON.stringify({ merchantId: config.merchantId, orderRef });
  const signature = generateHMAC(payload, config.secretKey);

  const response = await fetch(`${config.apiUrl}/Status`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Merchant-Id": config.merchantId,
      "X-Signature": signature,
    },
    body: payload,
  });

  return response.json();
}

export function generateIPNResponse(success: boolean): string {
  if (success) {
    return JSON.stringify({ status: "OK", message: "IPN received successfully" });
  }
  return JSON.stringify({ status: "FAIL", message: "Invalid signature" });
}
