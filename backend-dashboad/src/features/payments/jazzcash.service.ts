import crypto from "node:crypto";
import { AppError } from "../../utils/AppError.js";
import type { PaymentGatewayAdapter, DecryptedCredentials, InitiateParams, InitiateResult, VerifyParams, StatusResult } from "./gateway.adapter.js";

/**
 * JazzCash — Hosted "Page Redirection" checkout (the Daraz-style flow).
 *
 * The customer's browser form-POSTs the pp_* fields to the JazzCash merchant
 * form URL, authenticates (MPIN + OTP) on JazzCash's hosted page, and JazzCash
 * POSTs the result back to pp_ReturnURL. We never see the customer's wallet PIN.
 *
 * Credential mapping (see DecryptedCredentials):
 *   merchantId → pp_MerchantID,  secretKey → pp_Password,  apiKey → Integrity Salt.
 * The Integrity Salt is the HMAC-SHA256 key for pp_SecureHash and is never sent.
 */

const JC_VERSION = "1.1";

/** Format a Date as yyyyMMddHHmmss in Asia/Karachi (PKT, UTC+5, no DST). */
function formatPKTDate(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? "00";
  let hour = get("hour");
  if (hour === "24") hour = "00"; // some runtimes emit "24" at midnight
  return `${get("year")}${get("month")}${get("day")}${hour}${get("minute")}${get("second")}`;
}

/**
 * pp_SecureHash (official algorithm):
 *  1. Take all request fields (pp_ and ppmpf_) except pp_SecureHash.
 *  2. Sort field keys alphabetically (ASCII); take VALUES only, skipping empties.
 *  3. stringToSign = IntegritySalt + "&" + value1 + "&" + ... + "&" + valueN
 *  4. HMAC-SHA256(message = stringToSign, key = IntegritySalt) → UPPERCASE hex.
 */
function generateSecureHash(fields: Record<string, string>, integritySalt: string): string {
  const values = Object.keys(fields)
    .filter((k) => k !== "pp_SecureHash")
    .sort()
    .map((k) => fields[k])
    .filter((val) => val !== undefined && val !== null && val !== "");

  const stringToSign = `${integritySalt}&${values.join("&")}`;
  return crypto.createHmac("sha256", integritySalt).update(stringToSign, "utf8").digest("hex").toUpperCase();
}

function generateTxnRef(now: Date): string {
  // JazzCash requires pp_TxnRefNo = T + YYYYMMDDHHMMSS + optional NUMERIC suffix only.
  // Hex characters (A-F) in the suffix trigger pp_ResponseCode=110.
  // We receive `now` from the caller so the timestamp here always matches pp_TxnDateTime.
  const ts = formatPKTDate(now);
  const rand = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
  return `T${ts}${rand}`;  // 19 chars: T + 14-digit datetime + 4 random digits
}

function sanitizeBillRef(ref: string): string {
  return ref.replace(/[^a-zA-Z0-9]/g, "").substring(0, 20).toUpperCase() || "ORDER";
}

/** Inquiry API base differs from the hosted-form URL — derive it from the env. */
function inquiryUrl(formUrl: string): string {
  return formUrl.includes("sandbox")
    ? "https://sandbox.jazzcash.com.pk/ApplicationAPI/API/PaymentInquiry/Inquire"
    : "https://payments.jazzcash.com.pk/ApplicationAPI/API/PaymentInquiry/Inquire";
}

async function initiatePayment(params: InitiateParams, credentials: DecryptedCredentials): Promise<InitiateResult> {
  const integritySalt = credentials.apiKey || credentials.secretKey;
  const now = new Date();
  const txnRefNo = generateTxnRef(now);  // uses same `now` so pp_TxnRefNo timestamp === pp_TxnDateTime
  const txnDateTime = formatPKTDate(now);
  const expiryDateTime = formatPKTDate(new Date(now.getTime() + 24 * 60 * 60 * 1000));

  // pp_Amount is in the lowest unit (paisa) = rupees × 100, integer, no decimals.
  const amount = String(Math.round(params.amount * 100));
  const description = params.description.replace(/[^a-zA-Z0-9 ]/g, "").substring(0, 30) || "Order payment";

  const fields: Record<string, string> = {
    pp_Version: JC_VERSION,
    pp_TxnType: "MWALLET",
    pp_Language: "EN",
    pp_MerchantID: credentials.merchantId,
    pp_SubMerchantID: "",
    pp_Password: credentials.secretKey,
    // Standard JazzCash Page-Redirect form fields. Empty values are skipped by
    // the hash on BOTH sides, so including them is safe and matches the canonical
    // merchant form (some merchant configs reject a form that omits them).
    pp_BankID: "",
    pp_ProductID: "",
    pp_TxnRefNo: txnRefNo,
    pp_Amount: amount,
    pp_TxnCurrency: "PKR",
    pp_TxnDateTime: txnDateTime,
    pp_BillReference: sanitizeBillRef(params.orderRef),
    pp_Description: description,
    pp_TxnExpiryDateTime: expiryDateTime,
    pp_ReturnURL: params.returnUrl,
    ppmpf_1: params.orderRef.substring(0, 50),
  };

  // ppmpf_2 intentionally omitted: JazzCash validates it as a simple value and
  // returns pp_ResponseCode=110 when it receives a full URL with query parameters.
  // The backend return handler reconstructs the frontend redirect from env.frontend.url
  // + transaction.orderId (stored in ppmpf_1 / the transaction record) instead.

  fields.pp_SecureHash = generateSecureHash(fields, integritySalt);

  // Browser auto-submits this form to JazzCash's hosted page.
  return {
    gatewayTxnId: txnRefNo,
    formPost: { url: credentials.apiUrl, fields },
    rawResponse: { initiated: true, txnRefNo },
  };
}

async function verifyPayment(params: VerifyParams, credentials: DecryptedCredentials): Promise<boolean> {
  // credentials.apiKey must be the Integrity Salt from JazzCash portal.
  // If it was not saved in the shop gateway config, we fall back to the Password —
  // that will produce a wrong HMAC and verification will always fail.
  if (!credentials.apiKey) {
    console.error(
      "[JazzCash verifyPayment] WARNING: Integrity Salt (apiKey) is not configured for this shop. " +
      "Go to Payment Settings → JazzCash → Update and paste the Integrity Salt from your JazzCash merchant portal."
    );
  }
  const integritySalt = credentials.apiKey || credentials.secretKey;
  const { pp_SecureHash, ...returned } = params.rawData;
  if (!pp_SecureHash) {
    console.error("[JazzCash verifyPayment] No pp_SecureHash in JazzCash response — cannot verify.");
    return false;
  }

  const expected = generateSecureHash(returned, integritySalt);
  // Constant-time compare of equal-length hex strings.
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(pp_SecureHash.toUpperCase(), "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    console.error(
      "[JazzCash verifyPayment] HMAC mismatch. " +
      (credentials.apiKey
        ? "Check that the Integrity Salt in Payment Settings matches the one on the JazzCash portal."
        : "Integrity Salt (apiKey) is missing — add it in Payment Settings.") +
      ` pp_ResponseCode=${returned.pp_ResponseCode} pp_ResponseMessage=${returned.pp_ResponseMessage}`
    );
    return false;
  }

  if (returned.pp_ResponseCode !== "000") {
    console.error(
      `[JazzCash verifyPayment] HMAC valid but payment declined. ` +
      `pp_ResponseCode=${returned.pp_ResponseCode} pp_ResponseMessage=${returned.pp_ResponseMessage}`
    );
  }
  return returned.pp_ResponseCode === "000";
}

async function checkStatus(gatewayTxnId: string, credentials: DecryptedCredentials): Promise<StatusResult> {
  const integritySalt = credentials.apiKey || credentials.secretKey;

  const request: Record<string, string> = {
    pp_Version: JC_VERSION,
    pp_TxnRefNo: gatewayTxnId,
    pp_MerchantID: credentials.merchantId,
    pp_Password: credentials.secretKey,
  };
  request.pp_SecureHash = generateSecureHash(request, integritySalt);

  const response = await fetch(inquiryUrl(credentials.apiUrl), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    throw new AppError("JazzCash status inquiry failed", 502, "GATEWAY_INQUIRY_FAILED");
  }

  const data = (await response.json()) as Record<string, unknown>;
  // The inquiry echoes the actual payment outcome in pp_PaymentResponseCode
  // (falling back to pp_ResponseCode); "000" == settled.
  const paymentCode =
    (typeof data.pp_PaymentResponseCode === "string" && data.pp_PaymentResponseCode) ||
    (typeof data.pp_ResponseCode === "string" && data.pp_ResponseCode) ||
    "";
  return { isSettled: paymentCode === "000", status: paymentCode, gatewayData: data };
}

export const jazzcashAdapter: PaymentGatewayAdapter = {
  initiatePayment,
  verifyPayment,
  checkStatus,
};
