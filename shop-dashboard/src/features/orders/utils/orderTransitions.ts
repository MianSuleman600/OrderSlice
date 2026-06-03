// src/features/orders/utils/orderTransitions.ts
/**
 * Single source of truth for order status transitions on the frontend.
 *
 * This MIRRORS the backend `ALLOWED_TRANSITIONS` map in
 * backend-dashboad/src/features/orders/orders.enums.ts.
 * Keep the two in sync — the backend is authoritative and will reject
 * any transition that is not listed here.
 */

import type { OrderStatus } from '../schemas/orderSchemas';

/**
 * Map of `from` status -> list of statuses it may transition to.
 * Mirrors backend ALLOWED_TRANSITIONS exactly.
 */
export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  new: ['accepted', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['dispatched', 'delivered', 'cancelled'],
  dispatched: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

/** Returns true if `from` -> `to` is an allowed transition. */
export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Returns the list of statuses `from` is allowed to move to. */
export function getNextStatuses(from: OrderStatus): OrderStatus[] {
  return ALLOWED_TRANSITIONS[from] ?? [];
}

/**
 * The primary "forward" status to advance to from a given status (used for the
 * quick-action button on cards). This is the first non-cancelled target in the
 * allowed-transition list, i.e. the natural happy-path next step.
 * Returns null for terminal statuses (delivered, cancelled).
 */
export function getPrimaryNextStatus(from: OrderStatus): OrderStatus | null {
  const next = getNextStatuses(from).find((s) => s !== 'cancelled');
  return next ?? null;
}
