import crypto from "node:crypto";
import { env } from "../../config/env.js";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 16;
const TAG_LENGTH = 16;
const SALT_LENGTH = 16;
const KEY_LENGTH = 32;

// Version tag for the per-record-salt payload format.
//   v2:<saltB64>:<ivB64>:<tagB64>:<ctB64>
const V2_PREFIX = "v2";

// Legacy (pre-versioning) records were derived with this STATIC salt and stored
// as `iv:authTag:ciphertext` (all hex). We must keep deriving with this salt so
// existing gateway secrets continue to decrypt. New writes use a random salt.
const LEGACY_STATIC_SALT = "orderslice-payment-salt";

/**
 * Resolve and validate the master key material.
 *
 * Hardening: the AES key must be strong. We require >= 32 characters, OR a
 * base64/hex value that decodes to >= 32 bytes. Validation runs at module load
 * (see bottom of file) so the server fails fast on a weak key — but we mirror
 * how env.ts validates config (clear error) rather than crashing unrelated
 * test runs: the env default key (41 chars) satisfies this check, so tests and
 * local dev keep working without extra setup.
 */
function getMasterKey(): string {
  const key = env.payment.encryptionKey;
  if (!key) {
    throw new Error(
      "PAYMENT_ENCRYPTION_KEY is not set in your .env file. " +
      "Add: PAYMENT_ENCRYPTION_KEY=your-32-char-key-here",
    );
  }
  if (!isStrongKey(key)) {
    throw new Error(
      "PAYMENT_ENCRYPTION_KEY is too weak — must be at least 32 characters " +
      "(or a base64/hex value of at least 32 bytes). " +
      "Generate one with: openssl rand -base64 32",
    );
  }
  return key;
}

/** A key is strong if it is >= 32 chars, or decodes (base64/hex) to >= 32 bytes. */
function isStrongKey(key: string): boolean {
  if (key.length >= KEY_LENGTH) return true;

  // Hex: 64 hex chars == 32 bytes
  if (/^[0-9a-fA-F]+$/.test(key) && key.length % 2 === 0) {
    if (key.length / 2 >= KEY_LENGTH) return true;
  }

  // Base64 / base64url
  if (/^[A-Za-z0-9+/_-]+={0,2}$/.test(key)) {
    try {
      const decoded = Buffer.from(key, "base64");
      if (decoded.length >= KEY_LENGTH) return true;
    } catch {
      /* fall through */
    }
  }

  return false;
}

/** Derive a 32-byte AES key from the master key + the given salt. */
function deriveCipherKey(salt: crypto.BinaryLike): Buffer {
  return crypto.scryptSync(getMasterKey(), salt, KEY_LENGTH);
}

export function encrypt(text: string): string {
  if (!text) throw new Error("Cannot encrypt empty value");

  // New writes always use a RANDOM per-record salt (v2 format).
  const salt = crypto.randomBytes(SALT_LENGTH);
  const key = deriveCipherKey(salt);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [
    V2_PREFIX,
    salt.toString("base64"),
    iv.toString("base64"),
    authTag.toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

export function decrypt(encryptedText: string): string {
  if (!encryptedText) throw new Error("Cannot decrypt empty value");

  const parts = encryptedText.split(":");

  // ── v2 format: per-record salt ────────────────────────────────────────────
  if (parts[0] === V2_PREFIX) {
    if (parts.length !== 5) {
      throw new Error("Invalid encrypted payload format: expected v2:salt:iv:tag:ciphertext");
    }
    const [, saltB64, ivB64, tagB64, dataB64] = parts as [string, string, string, string, string];
    const salt = Buffer.from(saltB64, "base64");
    const iv = Buffer.from(ivB64, "base64");
    const authTag = Buffer.from(tagB64, "base64");
    if (iv.length !== IV_LENGTH || authTag.length !== TAG_LENGTH) {
      throw new Error("Invalid encrypted payload: IV or auth tag has wrong length");
    }
    const key = deriveCipherKey(salt);
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  }

  // ── Legacy format: static salt, hex-encoded iv:authTag:ciphertext ─────────
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted payload format: expected iv:authTag:ciphertext");
  }
  const [ivHex, tagHex, data] = parts as [string, string, string];
  if (ivHex.length !== IV_LENGTH * 2 || tagHex.length !== TAG_LENGTH * 2) {
    throw new Error("Invalid encrypted payload: IV or auth tag has wrong length");
  }
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(tagHex, "hex");
  const key = deriveCipherKey(LEGACY_STATIC_SALT);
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

// ── Fail-fast key validation at module load ──────────────────────────────────
// Surfaces a weak/missing PAYMENT_ENCRYPTION_KEY at startup rather than on the
// first encrypt/decrypt call. getMasterKey() throws a clear error if invalid.
getMasterKey();
