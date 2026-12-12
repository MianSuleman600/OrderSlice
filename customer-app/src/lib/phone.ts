// src/lib/phone.ts
//
// Pakistani mobile helpers shared by checkout and guest checkout.
// The canonical local form is 03XXXXXXXXX (11 digits). Stored profile phones are
// E.164 (+923XXXXXXXXX), so inputs are normalised before validation.

/** Convert 03…, +923…, 923… or 3… to the local 03XXXXXXXXX form. */
export function toLocalPakistaniMobile(value: string | null | undefined): string {
  const digits = (value ?? '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('92')) return `0${digits.slice(2)}`;
  if (digits.length === 10 && digits.startsWith('3')) return `0${digits}`;
  return digits;
}

/** True when the value is already in local 03XXXXXXXXX form. */
export function isValidPakistaniMobile(value: string): boolean {
  return /^03\d{9}$/.test(value);
}

/**
 * Normalise free-form input while the user types: strips separators, converts
 * +923… to 03… and caps the value at 11 digits.
 */
export function normalizePakistaniMobileInput(value: string): string {
  return toLocalPakistaniMobile(value).slice(0, 11);
}
