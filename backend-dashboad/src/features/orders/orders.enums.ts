// src/features/orders/orders.enums.ts


export enum OrderStatus {
  new        = "new",
  accepted   = "accepted",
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
  [OrderStatus.new]:        [OrderStatus.accepted,   OrderStatus.cancelled],
  [OrderStatus.accepted]:   [OrderStatus.preparing,  OrderStatus.cancelled],
  [OrderStatus.preparing]:  [OrderStatus.ready,      OrderStatus.cancelled],
  [OrderStatus.ready]:      [OrderStatus.dispatched, OrderStatus.delivered, OrderStatus.cancelled],
  [OrderStatus.dispatched]: [OrderStatus.delivered,  OrderStatus.cancelled],
  [OrderStatus.delivered]:  [],
  [OrderStatus.cancelled]:  [],
};
export const STATUS_NOTIFICATION_TYPE: Partial<Record<OrderStatus, NotificationType>> = {
  [OrderStatus.cancelled]: NotificationType.warning,
  [OrderStatus.ready]: NotificationType.success,
  [OrderStatus.delivered]: NotificationType.success,
};
