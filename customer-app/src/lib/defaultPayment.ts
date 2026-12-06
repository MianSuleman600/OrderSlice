'use client';

export type PreferredPaymentMethod = 'cash' | 'jazzcash' | 'easypaisa';

export const DEFAULT_PAYMENT_STORAGE_KEY = 'os_default_payment';

const VALID_METHODS = new Set<PreferredPaymentMethod>(['cash', 'jazzcash', 'easypaisa']);

export function getDefaultPaymentMethod(): PreferredPaymentMethod | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DEFAULT_PAYMENT_STORAGE_KEY);
    if (raw && VALID_METHODS.has(raw as PreferredPaymentMethod)) {
      return raw as PreferredPaymentMethod;
    }
  } catch {
    // Ignore storage access errors.
  }
  return null;
}

export function setDefaultPaymentMethod(method: PreferredPaymentMethod): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEFAULT_PAYMENT_STORAGE_KEY, method);
  } catch {
    // Ignore storage access errors.
  }
}

export function clearDefaultPaymentMethod(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DEFAULT_PAYMENT_STORAGE_KEY);
  } catch {
    // Ignore storage access errors.
  }
}
