import crypto from "node:crypto";
import { env } from "../../config/env.js";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 16;
const TAG_LENGTH = 16;

function deriveKey(): string {
  const key = env.payment.encryptionKey;
  if (!key) {
    throw new Error(
      "PAYMENT_ENCRYPTION_KEY is not set in your .env file. " +
      "Add: PAYMENT_ENCRYPTION_KEY=your-32-char-key-here",
    );
  }
  if (key.length < 8) {
    throw new Error("PAYMENT_ENCRYPTION_KEY is too short — must be at least 8 characters");
  }
  return key;
}

function getCipherKey(): Buffer {
  return crypto.scryptSync(deriveKey(), "orderslice-payment-salt", 32);
}

export function encrypt(text: string): string {
  if (!text) throw new Error("Cannot encrypt empty value");
  const key = getCipherKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag().toString("hex");
  return `${iv.toString("hex")}:${authTag}:${encrypted}`;
}

export function decrypt(encryptedText: string): string {
  if (!encryptedText) throw new Error("Cannot decrypt empty value");
  const key = getCipherKey();
  const parts = encryptedText.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted payload format: expected iv:authTag:ciphertext");
  }
  const [ivHex, tagHex, data] = parts as [string, string, string];
  if (ivHex.length !== IV_LENGTH * 2 || tagHex.length !== TAG_LENGTH * 2) {
    throw new Error("Invalid encrypted payload: IV or auth tag has wrong length");
  }
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(tagHex, "hex");
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(data, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}

export function safeDecrypt(encryptedText: string | null | undefined): string | null {
  if (!encryptedText) return null;
  try {
    return decrypt(encryptedText);
  } catch {
    return null;
  }
}

export function generateHMAC(payload: string, secret: string): string {
  if (!payload) throw new Error("Cannot generate HMAC for empty payload");
  if (!secret) throw new Error("Cannot generate HMAC with empty secret");
  return crypto.createHmac("sha256", secret).update(payload, "utf8").digest("hex");
}

export function verifyHMAC(payload: string, signature: string, secret: string): boolean {
  try {
    const expected = generateHMAC(payload, secret);
    if (expected.length !== signature.length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(signature, "utf8"));
  } catch {
    return false;
  }
}
