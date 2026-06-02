import crypto from "node:crypto";
import { AppError } from "../../utils/AppError.js";
import type { PaymentGatewayAdapter, DecryptedCredentials, InitiateParams, InitiateResult, VerifyParams, StatusResult } from "./gateway.adapter.js";

/**
 * EasyPaisa — "Easypay" hosted checkout (the Daraz-style flow).
 *
 * The customer's browser form-POSTs to Easypaisa's Index.jsf page, pays there,
 * and Easypaisa returns to our postBackURL (and also calls our IPN webhook with
 * the authoritative transaction_status). We never see the customer's PIN.
 *
 * Credential mapping (see DecryptedCredentials):
 *   merchantId → storeId,  secretKey → Hash Key (AES-128-ECB key, 16 bytes).
 *
 * merchantHashedReq = base64( AES-128-ECB( sorted "key=value&..." , HashKey ) ).
 */

/** Format a Date as "YYYYMMDD HHMMSS" (literal space) in Asia/Karachi (PKT). */
function formatPKTExpiry(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? "00";
  let hour = get("hour");
  if (hour === "24") hour = "00";
  return `${get("year")}${get("month")}${get("day")} ${hour}${get("minute")}${get("second")}`;
}

function generateOrderRef(seed: string): string {
  const ts = formatPKTExpiry(new Date()).replace(/\D/g, "");
  const clean = seed.replace(/[^a-zA-Z0-9]/g, "").substring(0, 8).toUpperCase();
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `EP${clean}${ts.substring(8)}${rand}`.substring(0, 20);
}

/** AES-128-ECB + Base64. The Hash Key is the raw 16-byte AES key (not a salt). */
function encryptHashedReq(plaintext: string, hashKey: string): string {
  let keyBuf = Buffer.from(hashKey, "utf8");
  if (keyBuf.length !== 16) {
    // AES-128 needs exactly 16 bytes — normalise defensively (the real Easypaisa
    // Hash Key is 16 chars; a wrong length will be rejected by the gateway too).
    const fixed = Buffer.alloc(16);
    keyBuf.copy(fixed);
    keyBuf = fixed;
  }
  const cipher = crypto.createCipheriv("aes-128-ecb", keyBuf, null);
  cipher.setAutoPadding(true); // PKCS#7
  return Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]).toString("base64");
}

/** Build the alphabetical "key=value&..." string over exactly the POSTed fields. */
function buildHashString(fields: Record<string, string>): string {
  return Object.keys(fields)
    .sort()
    .map((k) => `${k}=${fields[k]}`)
    .join("&");
}

function formatPakistaniMobile(mobile?: string): string {
  if (!mobile) return "";
  let digits = mobile.replace(/\D/g, "");
  if (digits.startsWith("923") && digits.length === 12) digits = "0" + digits.substring(2);
  if (digits.startsWith("3") && digits.length === 10) digits = "0" + digits;
  return digits.length === 11 ? digits : "";
}

async function initiatePayment(params: InitiateParams, credentials: DecryptedCredentials): Promise<InitiateResult> {
  const orderRefNum = params.orderRef ? generateOrderRef(params.orderRef) : generateOrderRef("ORDER");
  const expiryDate = formatPKTExpiry(new Date(Date.now() + 24 * 60 * 60 * 1000));

  // Easypay amount: rupees with exactly one decimal place (e.g. "10.0").
  const fields: Record<string, string> = {
    amount: params.amount.toFixed(1),
    autoRedirect: "1",
    expiryDate,
    orderRefNum,
    postBackURL: params.returnUrl,
    storeId: credentials.merchantId,
  };
  const mobile = formatPakistaniMobile(params.customerMobile);
  if (params.customerEmail) fields.emailAddr = params.customerEmail;
  if (mobile) fields.mobileNum = mobile;

  // Hash is computed over EXACTLY the fields we POST (alphabetical key=value).
  const merchantHashedReq = encryptHashedReq(buildHashString(fields), credentials.secretKey);

  return {
    gatewayTxnId: orderRefNum,
    formPost: {
      url: credentials.apiUrl, // Index.jsf
      fields: { ...fields, merchantHashedReq },
    },
    rawResponse: { initiated: true, orderRefNum },
  };
}

/**
 * Easypay redirect/IPN params are not HMAC-signed. We accept settlement when:
 *  - the IPN says transaction_status === "PAID" (and store_id matches), OR
 *  - the browser return says desc === "0000" / status Success / success true.
 * Authoritative confirmation comes from the IPN + amount reconciliation.
 */
async function verifyPayment(params: VerifyParams, credentials: DecryptedCredentials): Promise<boolean> {
  const d = params.rawData ?? {};

  // IPN shape (server-to-server, authoritative).
  const ipnStatus = (d.transaction_status ?? "").toString().toUpperCase();
  if (ipnStatus) {
    const storeOk = !d.store_id || String(d.store_id) === String(credentials.merchantId);
    return ipnStatus === "PAID" && storeOk;
  }

  // Browser-return shape.
  const desc = (d.desc ?? "").toString();
  const status = (d.status ?? d.result ?? "").toString().toUpperCase();
  const success = (d.success ?? "").toString().toLowerCase();
  return desc === "0000" || status === "SUCCESS" || status === "OK" || status === "PAID" || success === "true";
}

/**
 * The Easypay redirect product has no public server-to-server status inquiry —
 * the IPN webhook is the authoritative confirmation. Report "not settled" so the
 * reconciliation cron leaves the txn pending (retrying) and only fails it after
 * the long TTL if no IPN ever arrives.
 */
async function checkStatus(_gatewayTxnId: string, _credentials: DecryptedCredentials): Promise<StatusResult> {
  return { isSettled: false, status: "inquiry_unsupported", gatewayData: {} };
}

export const easypaisaAdapter: PaymentGatewayAdapter = {
  initiatePayment,
  verifyPayment,
  checkStatus,
};
