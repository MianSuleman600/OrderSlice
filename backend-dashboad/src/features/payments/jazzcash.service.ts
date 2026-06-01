import { generateHMAC } from "./encryption.service.js";
import { AppError } from "../../utils/AppError.js";
import type { PaymentGatewayAdapter, DecryptedCredentials, InitiateParams, InitiateResult, VerifyParams, StatusResult } from "./gateway.adapter.js";

function isV2Api(apiUrl: string): boolean {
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

/** JazzCash v2.0 hash: sort params alphabetically, join as key=value&key=value, append integrity salt, HMAC-SHA256 */
function generateSecureHash(request: Record<string, string>, secretKey: string, apiUrl: string): string {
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

async function initiatePayment(params: InitiateParams, credentials: DecryptedCredentials): Promise<InitiateResult> {
  const txnRefNo = generateTxnRef();
  const useV2 = isV2Api(credentials.apiUrl);
  const txnDateTime = formatDate();

  // v2.0 expects amount in rupees, older API expects in paisas (×100)
  const amount = useV2
    ? String(Math.round(params.amount))
    : String(Math.round(params.amount * 100));

  const request: Record<string, string> = {
    pp_Version: "2.0",
    pp_TxnType: "MWALLET",
    pp_Language: "EN",
    pp_MerchantID: credentials.merchantId,
    pp_Password: credentials.secretKey,
    pp_TxnRefNo: txnRefNo,
    pp_Amount: amount,
    pp_TxnCurrency: "PKR",
    pp_TxnDateTime: txnDateTime,
    pp_BillReference: params.orderRef,
    pp_Description: params.description.substring(0, 30),
    pp_ReturnURL: params.returnUrl,
  };

  // v2.0 requires expiry datetime and IsRegisteredCustomer
  if (useV2) {
    request.pp_TxnExpiryDateTime = formatExpiryDate();
    request.pp_IsRegisteredCustomer = "No";
  }

  if (params.customerEmail) request.ppmpf_1 = params.customerEmail;
  if (params.customerMobile) request.ppmpf_2 = params.customerMobile;

  const pp_SecureHash = generateSecureHash(request, credentials.secretKey, credentials.apiUrl);

  const paymentRequest = { ...request, pp_SecureHash };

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
    throw new AppError(errorMsg, 400, "GATEWAY_REJECTED");
  }

  if (!redirectUrl) {
    throw new AppError("JazzCash did not return a redirect URL", 502, "GATEWAY_MISSING_URL");
  }

  return { gatewayTxnId: txnRefNo, redirectUrl, rawResponse: data };
}

async function verifyPayment(params: VerifyParams, credentials: DecryptedCredentials): Promise<boolean> {
  const { pp_ResponseCode, pp_SecureHash } = params.rawData;
  if (!pp_SecureHash) return false;

  // JazzCash return hash formula: txnRefNo & ResponseCode
  const hashData = `${params.gatewayTxnId}&${pp_ResponseCode}`;
  const expectedHash = generateHMAC(hashData, credentials.secretKey).toUpperCase();
  const isValid = expectedHash === pp_SecureHash.toUpperCase();

  if (!isValid) return false;

  return pp_ResponseCode === "000";
}

async function checkStatus(gatewayTxnId: string, credentials: DecryptedCredentials): Promise<StatusResult> {
  const dateTime = formatDate();
  const useV2 = isV2Api(credentials.apiUrl);

  const request: Record<string, string> = {
    pp_Version: "2.0",
    pp_TxnType: "INQUIRY",
    pp_Language: "EN",
    pp_MerchantID: credentials.merchantId,
    pp_Password: credentials.secretKey,
    pp_TxnRefNo: gatewayTxnId,
    pp_TxnDateTime: dateTime,
  };

  if (useV2) {
    request.pp_TxnExpiryDateTime = formatExpiryDate();
  }

  const pp_SecureHash = generateSecureHash(request, credentials.secretKey, credentials.apiUrl);

  const statusUrl = useV2 ? credentials.apiUrl : `${credentials.apiUrl}/Status`;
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
