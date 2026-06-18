// src/utils/currency.ts
export function formatPKR(amount: number | null | undefined): string {
  const n = Number(amount ?? 0);
  if (!isFinite(n)) return 'Rs. 0';
  return new Intl.NumberFormat('ur-PK', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);
}

// Alternative simple version (no locale issues in some environments)
export function formatPKRSimple(amount: number): string {
  return `₨${amount.toLocaleString('en-US', { minimumFractionDigits: 0 })}`;
}