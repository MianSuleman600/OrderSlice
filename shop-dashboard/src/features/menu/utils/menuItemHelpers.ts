import { MenuItem, ItemVariant } from '../types';
import { calculateDiscountPercentage } from './priceCalculations';

/**
 * PRODUCTION-LEVEL INVENTORY LOGIC
 * Determines the visual status of an item based on stock levels.
 */
export const getItemStockStatus = (item: MenuItem) => {
  // 1. Manually disabled items take precedence
  if (!item.isActive) return 'inactive';
  
  // 2. If inventory tracking is off, it's always "active"
  if (!item.trackInventory) return 'active';
  
  const stock = item.stockQuantity ?? 0;
  const threshold = item.lowStockThreshold ?? 5;

  // 3. Stock checks
  if (stock <= 0) return 'out_of_stock';
  if (stock <= threshold) return 'low_stock';
  
  return 'active';
};

/**
 * BADGE LOGIC: NEW ARRIVALS
 * Handles the logic for automatically expiring "NEW" badges.
 */
export const shouldShowNewBadge = (item: MenuItem): boolean => {
  if (!item.isNew) return false;
  
  // If no date is set, but isNew is true, show it indefinitely
  if (!item.newUntil) return true;
  
  const expiryDate = new Date(item.newUntil);
  
  // Ensure the date is valid and hasn't passed yet
  return !isNaN(expiryDate.getTime()) && new Date() < expiryDate;
};

/**
 * VARIANT DISCOUNT HELPER
 * Calculates the savings for a specific size (S, M, L, XL).
 */
export const getVariantDiscount = (variant: ItemVariant): number => {
  const original = variant.originalPrice;
  
  // Use the refined utility we created in the previous step
  return calculateDiscountPercentage(original ?? undefined, variant.sellingPrice);
};

/**
 * AVAILABILITY CHECKER
 * Checks if an item is available for the current service type.
 */
export const isAvailableForService = (
  item: MenuItem, 
  service: 'dineIn' | 'takeaway' | 'delivery'
): boolean => {
  const serviceMap = {
    dineIn: item.availableDineIn,
    takeaway: item.availableTakeaway,
    delivery: item.availableDelivery,
  };
  return serviceMap[service] ?? false;
};
