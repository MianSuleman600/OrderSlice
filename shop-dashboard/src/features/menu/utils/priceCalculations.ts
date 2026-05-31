import { ItemVariant } from '../types';

/**
 * PRODUCTION-LEVEL PRICE UTILITIES
 * These functions handle the financial math of the application.
 */

/**
 * 1. Calculate Discount Percentage
 * Used to show "-20%" badges on items.
 */
export const calculateDiscountPercentage = (
  originalPrice: number | undefined,
  sellingPrice: number
): number => {
  // Defensive check: if no original price or prices are invalid, return 0
  if (!originalPrice || originalPrice <= 0 || sellingPrice >= originalPrice) {
    return 0;
  }
  return Math.round(((originalPrice - sellingPrice) / originalPrice) * 100);
};

/**
 * 2. Calculate Savings
 * Used to show "Save PKR 200" in the UI.
 */
export const calculateSavings = (
  originalPrice: number | undefined,
  sellingPrice: number
): number => {
  if (!originalPrice) return 0;
  const savings = originalPrice - sellingPrice;
  return savings > 0 ? savings : 0;
};

/**
 * 3. Calculate Deal Discount
 * Specifically for the "Deals" feature where multiple items are bundled.
 */
export const calculateDealDiscount = (
  itemsTotal: number,
  dealPrice: number
): { savings: number; percentage: number } => {
  const savings = Math.max(0, itemsTotal - dealPrice);
  const percentage = itemsTotal > 0 
    ? Math.round((savings / itemsTotal) * 100) 
    : 0;
  
  return { savings, percentage };
};

/**
 * 4. Format Price (The "Future Theme" Formatter)
 * Uses the Intl API to ensure PKR is displayed correctly.
 * Example: 1500 -> PKR 1,500
 */
export const formatPrice = (
  price: number | undefined | null, 
  currency: string = 'PKR', 
  locale: string = 'en-PK'
): string => {
  if (price === undefined || price === null) return '---';
  
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price);
};

/**
 * 5. Get Price Range
 * Looks at all variants (S, M, L, XL) and finds the lowest and highest prices.
 * Essential for cards that show "Starting from PKR 800".
 */
export const getPriceRange = (variants: ItemVariant[] | undefined) => {
  if (!variants || variants.length === 0) {
    return { min: 0, max: 0, hasRange: false };
  }
  
  const prices = variants.map(v => v.sellingPrice);
  const min = Math.min(...prices);
  const max = Math.max(...prices);

  return {
    min,
    max,
    hasRange: min !== max // Returns true if there is a price difference between sizes
  };
};

/**
 * 6. Get Lowest Price from variants
 */
export const getLowestPrice = (variants: ItemVariant[]): number => {
  if (!variants || variants.length === 0) return 0;
  return Math.min(...variants.map((v) => v.sellingPrice));
};

/**
 * 7. Get Highest Price from variants
 */
export const getHighestPrice = (variants: ItemVariant[]): number => {
  if (!variants || variants.length === 0) return 0;
  return Math.max(...variants.map((v) => v.sellingPrice));
};