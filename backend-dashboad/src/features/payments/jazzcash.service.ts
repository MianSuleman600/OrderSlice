import crypto from "node:crypto";
import { AppError } from "../../utils/AppError.js";
import type { PaymentGatewayAdapter, DecryptedCredentials, InitiateParams, InitiateResult, VerifyParams, StatusResult } from "./gateway.adapter.js";

/** JazzCash Hosted Checkout always uses protocol version 1.1 */
const JC_VERSION = "1.1";

function isV2Url(apiUrl: string): boolean {
  return apiUrl.includes("2.0");
}

function formatDate(date?: Date): string {
  const now = date ?? new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const h = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  const s = String(now.getSeconds()).padStart(2, "0");
  return `${y}${m}${d}${h}${min}${s}`;
}

function formatExpiryDate(): string {
  const expiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return formatDate(expiry);
}

/**
 * JazzCash Hosted Checkout secure hash:
 * 1. Sort all params alphabetically (except pp_SecureHash)
 * 2. Concatenate as key=value&key=value&...
 * 3. Append Integrity Salt (pp_Password) at the end
 * 4. Apply SHA-256, convert to HEX, convert to UPPER CASE
 */
function generateSecureHash(request: Record<string, string>, secretKey: string): string {
  const sortedKeys = Object.keys(request).sort();
  const concatenated = sortedKeys.map((key) => `${key}=${request[key]}`).join("&");
  const hashData = `${concatenated}${secretKey}`;
  return crypto.createHash("sha256").update(hashData, "utf8").digest("hex").toUpperCase();
}

function generateTxnRef(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `JC${ts}${rand}`;
}

/**
 * JazzCash pp_BillReference must be alphanumeric only, max 20 chars.
 * Strip hyphens from UUIDs and truncate to 20 characters.
 */
function sanitizeBillRef(ref: string): string {
  return ref.replace(/[^a-zA-Z0-9]/g, "").substring(0, 20).toUpperCase();
}

async function initiatePayment(params: InitiateParams, credentials: DecryptedCredentials): Promise<InitiateResult> {
  const txnRefNo = generateTxnRef();
  const txnDateTime = formatDate();

  // Always send amount in paisas/minor units (×100)
  const amount = String(Math.round(params.amount * 100));

  const request: Record<string, string> = {
    pp_Version: JC_VERSION,
    pp_TxnType: "MWALLET",
    pp_Language: "EN",
    pp_MerchantID: credentials.merchantId,
    pp_Password: credentials.secretKey,
    pp_TxnRefNo: txnRefNo,
    pp_Amount: amount,
    pp_TxnCurrency: "PKR",
    pp_TxnDateTime: txnDateTime,
    pp_BillReference: sanitizeBillRef(params.orderRef),
    pp_Description: params.description.replace(/[^a-zA-Z0-9 ]/g, "").substring(0, 30),
    pp_ReturnURL: params.returnUrl,
  };

  // Add v2.0-specific fields
  if (isV2Url(credentials.apiUrl)) {
    request.pp_TxnExpiryDateTime = formatExpiryDate();
    request.pp_IsRegisteredCustomer = "No";
  }

  // ppmpf_1 = customer mobile number (required for MWALLET)
  // ppmpf_2 = customer email (optional)
  if (params.customerMobile) request.ppmpf_1 = params.customerMobile;
  if (params.customerEmail) request.ppmpf_2 = params.customerEmail;

  const pp_SecureHash = generateSecureHash(request, credentials.secretKey);

  const paymentRequest = { ...request, pp_SecureHash };

  console.log("[JazzCash] Sending to:", credentials.apiUrl);
  console.log("[JazzCash] ppmpf_1:", paymentRequest.ppmpf_1 ?? "(NOT SET)");
  console.log("[JazzCash] ppmpf_2:", paymentRequest.ppmpf_2 ?? "(NOT SET)");
  console.log("[JazzCash] pp_Version:", paymentRequest.pp_Version);
  console.log("[JazzCash] pp_Amount:", paymentRequest.pp_Amount);

  const response = await fetch(credentials.apiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(paymentRequest),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "Unknown error");
    throw new AppError(
      `JazzCash API error (${response.status}): ${errorBody}`,
      502,
      "GATEWAY_ERROR",
    );
  }

  const data = await response.json() as Record<string, unknown>;

  const redirectUrl = typeof data.pp_RedirectURL === "string" ? data.pp_RedirectURL : "";

  if (data.pp_ResponseCode !== "000") {
    const errorMsg = typeof data.pp_ResponseMessage === "string" ? data.pp_ResponseMessage : "JazzCash payment initiation failed";
    console.log("[JazzCash] FAILED. Response code:", data.pp_ResponseCode, "Message:", data.pp_ResponseMessage);
    console.log("[JazzCash] Full response:", JSON.stringify(data));
    throw new AppError(errorMsg, 400, "GATEWAY_REJECTED");
  }

  if (!redirectUrl) {
    console.log("[JazzCash] MISSING redirect URL. Full response:", JSON.stringify(data));
    throw new AppError("JazzCash did not return a redirect URL", 502, "GATEWAY_MISSING_URL");
  }

  return { gatewayTxnId: txnRefNo, redirectUrl, rawResponse: data };
}

async function verifyPayment(params: VerifyParams, credentials: DecryptedCredentials): Promise<boolean> {
  const { pp_SecureHash, ...returnedParams } = params.rawData;
  if (!pp_SecureHash) return false;

  // Hash all returned params (minus pp_SecureHash) sorted alphabetically
  // Formula: SHA256(sorted_key=value&...&key=value + INTEGRITY_SALT)
  const sortedKeys = Object.keys(returnedParams).sort();
  const concatenated = sortedKeys.map((key) => `${key}=${returnedParams[key]}`).join("&");
  const hashData = `${concatenated}${credentials.secretKey}`;
  const expectedHash = crypto.createHash("sha256").update(hashData, "utf8").digest("hex").toUpperCase();

  if (expectedHash !== pp_SecureHash.toUpperCase()) return false;

  return returnedParams.pp_ResponseCode === "000";
}

async function checkStatus(gatewayTxnId: string, credentials: DecryptedCredentials): Promise<StatusResult> {
  const dateTime = formatDate();

  const request: Record<string, string> = {
    pp_Version: JC_VERSION,
    pp_TxnType: "INQUIRY",
    pp_Language: "EN",
    pp_MerchantID: credentials.merchantId,
    pp_Password: credentials.secretKey,
    pp_TxnRefNo: gatewayTxnId,
    pp_TxnDateTime: dateTime,
  };

  if (isV2Url(credentials.apiUrl)) {
    request.pp_TxnExpiryDateTime = formatExpiryDate();
  }

  const pp_SecureHash = generateSecureHash(request, credentials.secretKey);

  const statusUrl = isV2Url(credentials.apiUrl) ? credentials.apiUrl : `${credentials.apiUrl}/Status`;
  const response = await fetch(statusUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...request, pp_SecureHash }),
  });

  if (!response.ok) {
    throw new AppError("JazzCash status inquiry failed", 502, "GATEWAY_INQUIRY_FAILED");
  }

  const data = await response.json() as Record<string, unknown>;
  const txnStatus = typeof data.pp_ResponseCode === "string" ? data.pp_ResponseCode : "";
  const isSettled = txnStatus === "000";

  return { isSettled, status: txnStatus, gatewayData: data };
}

export const jazzcashAdapter: PaymentGatewayAdapter = {
  initiatePayment,
  verifyPayment,
  checkStatus,
};
