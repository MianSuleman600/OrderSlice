import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import { generateHMAC } from "./encryption.service.js";

interface JazzCashPaymentRequest {
  pp_Version: string;
  pp_TxnType: string;
  pp_Language: string;
  pp_MerchantID: string;
  pp_Password: string;
  pp_TxnRefNo: string;
  pp_Amount: string;
  pp_TxnCurrency: string;
  pp_TxnDateTime: string;
  pp_BillReference: string;
  pp_Description: string;
  pp_ReturnURL: string;
  pp_SecureHash: string;
  ppmpf_1?: string;
  ppmpf_2?: string;
  ppmpf_3?: string;
  ppmpf_4?: string;
  ppmpf_5?: string;
}

function getConfig() {
  if (!env.payment.jazzcash.isConfigured) {
    throw new AppError("JazzCash is not configured", 503, "GATEWAY_NOT_CONFIGURED");
  }
  return {
    merchantId: env.payment.jazzcash.merchantId!,
    secretKey: env.payment.jazzcash.secretKey!,
    apiUrl: env.payment.jazzcash.apiUrl!,
  };
}

function formatDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const h = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  const s = String(now.getSeconds()).padStart(2, "0");
  return `${y}${m}${d}${h}${min}${s}`;
}

function generateSecureHash(request: Record<string, string>, secretKey: string): string {
  const sortedKeys = Object.keys(request).sort();
  const concatenated = sortedKeys.map((key) => `${key}=${request[key]}`).join("&");
  const hashData = `${concatenated}${secretKey}`;
  return generateHMAC(hashData, secretKey).toUpperCase();
}

function generateTxnRef(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `JC${ts}${rand}`;
}

export async function initiatePayment(params: {
  amount: number;
  billReference: string;
  description: string;
  returnUrl: string;
  customerEmail?: string;
  customerMobile?: string;
}) {
  const config = getConfig();
  const txnRefNo = generateTxnRef();
  const amount = String(Math.round(params.amount * 100));
  const txnDateTime = formatDate();

  const request: Record<string, string> = {
    pp_Version: "2.0",
    pp_TxnType: "MWALLET",
    pp_Language: "EN",
    pp_MerchantID: config.merchantId,
    pp_Password: config.secretKey,
    pp_TxnRefNo: txnRefNo,
    pp_Amount: amount,
    pp_TxnCurrency: "PKR",
    pp_TxnDateTime: txnDateTime,
    pp_BillReference: params.billReference,
    pp_Description: params.description.substring(0, 30),
    pp_ReturnURL: params.returnUrl,
  };

  if (params.customerEmail) request.ppmpf_1 = params.customerEmail;
  if (params.customerMobile) request.ppmpf_2 = params.customerMobile;

  const pp_SecureHash = generateSecureHash(request, config.secretKey);

  const paymentRequest: JazzCashPaymentRequest = {
    ...request,
    pp_SecureHash,
  } as JazzCashPaymentRequest;

  const response = await fetch(config.apiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(paymentRequest),
  });

  const data = await response.json();
  return { txnRefNo, response: data };
}

export async function verifyPayment(txnRefNo: string, pp_ResponseCode: string, pp_SecureHash: string): Promise<boolean> {
  const config = getConfig();
  const payload = `${txnRefNo}&${pp_ResponseCode}`;
  const expectedHash = generateHMAC(payload, config.secretKey).toUpperCase();
  return expectedHash === pp_SecureHash.toUpperCase();
}

export async function checkPaymentStatus(txnRefNo: string) {
  const config = getConfig();
  const dateTime = formatDate();

  const request: Record<string, string> = {
    pp_Version: "2.0",
    pp_TxnType: "INQUIRY",
    pp_Language: "EN",
    pp_MerchantID: config.merchantId,
    pp_Password: config.secretKey,
    pp_TxnRefNo: txnRefNo,
    pp_TxnDateTime: dateTime,
  };

  const pp_SecureHash = generateSecureHash(request, config.secretKey);

  const response = await fetch(`${config.apiUrl}/Status`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...request, pp_SecureHash }),
  });

  return response.json();
}
