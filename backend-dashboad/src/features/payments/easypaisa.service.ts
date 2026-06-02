import { generateHMAC, verifyHMAC } from "./encryption.service.js";
import { AppError } from "../../utils/AppError.js";
import type { PaymentGatewayAdapter, DecryptedCredentials, InitiateParams, InitiateResult, VerifyParams, StatusResult } from "./gateway.adapter.js";

function generateOrderRef(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `EP${ts}${rand}`;
}

async function initiatePayment(params: InitiateParams, credentials: DecryptedCredentials): Promise<InitiateResult> {
  const orderRef = params.orderRef || generateOrderRef();
  const amountInCents = Math.round(params.amount * 100);

  const payload = {
    merchantId: credentials.merchantId,
    orderRef,
    amount: amountInCents,
    description: params.description.substring(0, 50),
    returnUrl: params.returnUrl,
    cancelUrl: params.returnUrl,
    customerName: params.customerName || "Customer",
    customerEmail: params.customerEmail || "",
    customerMobile: params.customerMobile || "",
  };

  const signature = generateHMAC(JSON.stringify(payload), credentials.secretKey);

  const response = await fetch(credentials.apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Merchant-Id": credentials.merchantId,
      "X-Signature": signature,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "Unknown error");
    throw new AppError(
      `EasyPaisa API error (${response.status}): ${errorBody}`,
      502,
      "GATEWAY_ERROR",
    );
  }

  const data = await response.json() as Record<string, unknown>;

  if (data.error) {
    throw new AppError(
      typeof data.error === "string" ? data.error : "EasyPaisa payment initiation failed",
      400,
      "GATEWAY_REJECTED",
    );
  }

  const redirectUrl = typeof data.paymentUrl === "string" ? data.paymentUrl : "";
  if (!redirectUrl) {
    throw new AppError("EasyPaisa did not return a payment URL", 502, "GATEWAY_MISSING_URL");
  }

  return { gatewayTxnId: orderRef, redirectUrl, rawResponse: data };
}

async function verifyPayment(params: VerifyParams, credentials: DecryptedCredentials): Promise<boolean> {
  const epStatus = params.rawData.status ?? params.rawData.result;
  const statusOk = epStatus === "OK" || epStatus === "success";
  if (!statusOk) return false;

  // A webhook secret MUST be configured to trust an IPN locally. Without a
  // valid HMAC over the exact raw body, we return false so the caller is forced
  // to fall back to the authenticated server-to-server status inquiry.
  if (!credentials.webhookSecret) return false;
  if (!params.signature || !params.rawBody) return false;

  return verifyHMAC(params.rawBody, params.signature, credentials.webhookSecret);
}

async function checkStatus(gatewayTxnId: string, credentials: DecryptedCredentials): Promise<StatusResult> {
  const payload = JSON.stringify({ merchantId: credentials.merchantId, orderRef: gatewayTxnId });
  const signature = generateHMAC(payload, credentials.secretKey);

  const response = await fetch(`${credentials.apiUrl}/Status`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Merchant-Id": credentials.merchantId,
      "X-Signature": signature,
    },
    body: payload,
  });

  if (!response.ok) {
    throw new AppError("EasyPaisa status inquiry failed", 502, "GATEWAY_INQUIRY_FAILED");
  }

  const data = await response.json() as Record<string, unknown>;
  const status = typeof data.status === "string" ? data.status : "";
  const isSettled = status === "success" || status === "OK" || status === "settled";

  return { isSettled, status, gatewayData: data };
}

function verifyWebhookSignature(payload: string, signature: string, credentials: DecryptedCredentials): boolean {
  return verifyHMAC(payload, signature, credentials.secretKey);
}

export function generateIPNResponse(success: boolean): string {
  if (success) {
    return JSON.stringify({ status: "OK", message: "IPN received successfully" });
  }
  return JSON.stringify({ status: "FAIL", message: "Invalid signature" });
}

export const easypaisaAdapter: PaymentGatewayAdapter = {
  initiatePayment,
  verifyPayment,
  checkStatus,
};

export { verifyWebhookSignature };
