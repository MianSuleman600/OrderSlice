import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format a monetary amount as PKR ("Rs"). The single source of truth for
 * currency display across the customer app. Accepts numbers, numeric strings,
 * or nullish (treated as 0). Returns e.g. "Rs 1,250".
 */
export function formatCurrency(value: number | string | null | undefined): string {
  const amount = Number(value ?? 0);
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Rs ${safe.toLocaleString("en-PK")}`;
}
