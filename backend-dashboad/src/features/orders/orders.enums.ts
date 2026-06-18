// src/features/orders/orders.enums.ts


export enum OrderStatus {
  new        = "new",
  accepted   = "accepted",
  rejected   = "rejected",
  preparing  = "preparing",
  ready      = "ready",
  dispatched = "dispatched",
  delivered  = "delivered",
  cancelled  = "cancelled",
}

export enum OrderType {
  delivery = "delivery",
  takeaway = "takeaway",
  dine_in  = "dine_in",
  online   = "online",
}

export enum PaymentType {
  cash   = "cash",
  card   = "card",
  online = "online",
}

export enum NotificationType {
  info    = "info",
  success = "success",
  warning = "warning",
  error   = "error",
}

export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  // Only new orders can be rejected — once accepted the shop must cancel.
  [OrderStatus.new]:        [OrderStatus.accepted,   OrderStatus.rejected, OrderStatus.cancelled],
  [OrderStatus.accepted]:   [OrderStatus.preparing,  OrderStatus.cancelled],
  [OrderStatus.rejected]:   [],
  [OrderStatus.preparing]:  [OrderStatus.ready,      OrderStatus.cancelled],
  [OrderStatus.ready]:      [OrderStatus.dispatched, OrderStatus.delivered, OrderStatus.cancelled],
  [OrderStatus.dispatched]: [OrderStatus.delivered,  OrderStatus.cancelled],
  [OrderStatus.delivered]:  [],
  [OrderStatus.cancelled]:  [],
};

export const STATUS_NOTIFICATION_TYPE: Partial<Record<OrderStatus, NotificationType>> = {
  [OrderStatus.rejected]:  NotificationType.warning,
  [OrderStatus.cancelled]: NotificationType.warning,
  [OrderStatus.ready]:     NotificationType.success,
  [OrderStatus.delivered]: NotificationType.success,
};

/** Statuses where inventory reservation has NOT yet been consumed (safe to release). */
export const PRE_CONSUMPTION_STATUSES = new Set<OrderStatus>([
  OrderStatus.new,
  OrderStatus.accepted,
  OrderStatus.rejected,
]);
