import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import dotenv from "dotenv";

// Load backend .env
const envPath = path.resolve(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
  console.log("Loaded backend .env variables from:", envPath);
} else {
  console.error("Could not find backend .env file at:", envPath);
  process.exit(1);
}

const merchantId = process.env.JAZZCASH_MERCHANT_ID;
const secretKey = process.env.JAZZCASH_SECRET_KEY;
const apiUrl = "https://sandbox.jazzcash.com.pk/ApplicationAPI/API/Payment/DoTransaction";

if (!merchantId || !secretKey) {
  console.error("Missing JAZZCASH_MERCHANT_ID or JAZZCASH_SECRET_KEY in backend .env");
  process.exit(1);
}

console.log("Using Merchant ID:", merchantId);
console.log("Using API URL:", apiUrl);

function formatDate(date) {
  const now = date ?? new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const h = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  const s = String(now.getSeconds()).padStart(2, "0");
  return `${y}${m}${d}${h}${min}${s}`;
}

function generateSecureHash(request, secretKey) {
  const sortedKeys = Object.keys(request).sort();
  const concatenated = sortedKeys.map((key) => `${key}=${request[key]}`).join("&");
  const hashData = `${concatenated}${secretKey}`;
  return crypto.createHash("sha256").update(hashData, "utf8").digest("hex").toUpperCase();
}

async function validateStatusInquiry() {
  const dateTime = formatDate();
  const testTxnRef = `JC${Date.now().toString(36).toUpperCase()}`;

  const request = {
    pp_Version: "1.1",
    pp_TxnType: "INQUIRY",
    pp_Language: "EN",
    pp_MerchantID: merchantId,
    pp_Password: secretKey,
    pp_TxnRefNo: testTxnRef,
    pp_TxnDateTime: dateTime,
  };

  const pp_SecureHash = generateSecureHash(request, secretKey);
  const statusRequest = { ...request, pp_SecureHash };

  const statusUrl = apiUrl.includes("2.0") ? apiUrl : `${apiUrl}/Status`;
  console.log(`Sending status inquiry for txn ${testTxnRef} to ${statusUrl}...`);

  try {
    const response = await fetch(statusUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(statusRequest),
    });

    console.log("HTTP Response Status:", response.status);
    const data = await response.json();
    console.log("JazzCash Response Payload:", JSON.stringify(data, null, 2));

    // ResponseCode "112" is usually "Transaction Not Found", which is correct for a dummy transaction.
    // "000" is success. Any well-formed response from JazzCash indicates signature and credentials are valid.
    if (data.pp_ResponseCode === "112" || data.pp_ResponseCode === "000" || data.pp_ResponseMessage?.toLowerCase().includes("not found")) {
      console.log("✅ SUCCESS: Signature verified by JazzCash sandbox, and API responded correctly.");
    } else {
      console.log("⚠️ WARNING: JazzCash API responded with code:", data.pp_ResponseCode, "-", data.pp_ResponseMessage);
    }
  } catch (err) {
    console.error("❌ ERROR communicating with JazzCash API:", err);
  }
}

validateStatusInquiry();
