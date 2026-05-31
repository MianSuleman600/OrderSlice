import { format, parseISO } from 'date-fns';

export function formatCurrencyPKR(value: number | string | null | undefined) {
  const numericValue = Number(value ?? 0);

  return `Rs ${new Intl.NumberFormat('en-PK', {
    maximumFractionDigits: 0,
  }).format(Number.isFinite(numericValue) ? numericValue : 0)}`;
}

export function formatCurrencyPKRCompact(value: number | string | null | undefined) {
  const numericValue = Number(value ?? 0);

  return `Rs ${new Intl.NumberFormat('en-PK', {
    maximumFractionDigits: 1,
    notation: 'compact',
  }).format(Number.isFinite(numericValue) ? numericValue : 0)}`;
}

export function formatChartDate(value: string) {
  return format(parseISO(value), 'dd MMM');
}
