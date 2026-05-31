// ─────────────────────────────────────────────────────────
// inventoryCalculations.ts
//
// CHANGE LOG:
// • CRITICAL FIX — overstock edge case when parLevel = 0:
//   Old code: item.currentStock > item.parLevel * 1.3
//   If parLevel is 0 (common on a freshly created item),
//   then 0 * 1.3 = 0, and ANY stock amount returns 'overstock'.
//   This made every new item show "Overstock" immediately after creation.
//   Fix: guard with `item.parLevel > 0` before evaluating overstock.
//
// • Added JSDoc to every export — calculations are business logic,
//   not self-evident. Comments explain the real-world meaning of
//   each threshold so any developer can maintain them without guessing.
//
// • getStockValue: added a guard for negative currentStock (can happen
//   if a bug writes a negative value) — return 0 instead of negative value.
//   A negative stock value on a dashboard is confusing and wrong.
// ─────────────────────────────────────────────────────────

import { InventoryHealthStatus, InventoryItem } from '../types';

/**
 * Returns the health status of an inventory item based on its current stock
 * relative to its reorder and par thresholds.
 *
 * Real-world meaning:
 *   'out'       — physically nothing on the shelf. Menu items using this
 *                 ingredient must be marked unavailable immediately.
 *   'low'       — stock has hit or fallen below the reorder point.
 *                 The manager should trigger a purchase order now.
 *   'overstock' — stock is more than 30% above par level.
 *                 Typically means last order was too large or demand dropped.
 *   'healthy'   — stock is between reorderPoint and parLevel * 1.3.
 *                 No action needed.
 */
export const getInventoryHealthStatus = (item: InventoryItem): InventoryHealthStatus => {
  // Out of stock: zero or negative (data anomaly treated as out).
  if (item.currentStock <= 0) return 'out';

  // Low stock: at or below the reorder alarm threshold.
  if (item.currentStock <= item.reorderPoint) return 'low';

  // CHANGE: guard parLevel > 0 to prevent false 'overstock' on new items
  // that have not yet had a parLevel set (defaults to 0).
  if (item.parLevel > 0 && item.currentStock > item.parLevel * 1.3) return 'overstock';

  return 'healthy';
};

/**
 * Returns a human-readable label for a given health status.
 * Used in badges, tooltips, and accessibility text.
 */
export const getInventoryStatusLabel = (status: InventoryHealthStatus): string => {
  const labels: Record<InventoryHealthStatus, string> = {
    out: 'Out of Stock',
    low: 'Low Stock',
    overstock: 'Overstock',
    healthy: 'Healthy',
  };
  return labels[status];
};

/**
 * Returns the total monetary value of current stock.
 * Formula: currentStock * costPerUnit
 *
 * Used on the dashboard "Stock Value" stat card and per-row in the table.
 * CHANGE: returns 0 for negative stock (data anomaly guard).
 * Negative stock value on a dashboard is meaningless and alarming to managers.
 */
export const getStockValue = (item: InventoryItem): number => {
  if (item.currentStock <= 0) return 0;
  return item.currentStock * item.costPerUnit;
};

/**
 * Returns how many units need to be ordered to reach par level.
 * If stock is already at or above par level, returns 0 (no order needed).
 *
 * Real-world use: when the reorder alert fires, the manager needs to know
 * not just "order now" but "order HOW MUCH." This calculation gives them that.
 *
 * Example: parLevel = 25 kg, currentStock = 8 kg → order 17 kg.
 */
export const getReorderQuantity = (item: InventoryItem): number => {
  if (item.parLevel <= 0) return 0;
  const needed = item.parLevel - item.currentStock;
  // If stock is already above par (overstock scenario), nothing to order.
  return Math.max(0, Number(needed.toFixed(3)));
};

/**
 * Returns true if this item should trigger a reorder alert.
 * Separated from getInventoryHealthStatus so callers can filter
 * without string comparison.
 */
export const needsReorder = (item: InventoryItem): boolean => {
  const status = getInventoryHealthStatus(item);
  return status === 'out' || status === 'low';
};

/**
 * Returns the percentage of par level currently in stock.
 * Used for progress bars and visual stock level indicators.
 * Clamped to [0, 150] — anything above 150% is displayed as overflow.
 *
 * Returns 0 if parLevel is 0 (not yet configured).
 */
export const getStockPercentage = (item: InventoryItem): number => {
  if (item.parLevel <= 0) return 0;
  const pct = (item.currentStock / item.parLevel) * 100;
  return Math.min(150, Math.max(0, Number(pct.toFixed(1))));
};