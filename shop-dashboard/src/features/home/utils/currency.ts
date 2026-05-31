// src/utils/currency.ts
export function formatPKR(amount: number): string {
  return new Intl.NumberFormat('ur-PK', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

// Alternative simple version (no locale issues in some environments)
export function formatPKRSimple(amount: number): string {
  return `₨${amount.toLocaleString('en-US', { minimumFractionDigits: 0 })}`;
}