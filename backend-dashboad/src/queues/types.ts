// src/queues/types.ts
//
// Type-safe job data interfaces for all background queues.

export interface OrderAutoCancel {
  type:           "order_auto_cancel";
  shopId:         string;
  orderId:        string;
  timeoutMinutes: number;
}

export interface ReportGeneration {
  type:       "report_generation";
  shopId:     string;
  reportType: "sales" | "inventory" | "orders" | "payments";
  requestedBy: string;
}

export interface InventoryAlertSync {
  type:    "inventory_alert_sync";
  shopId:  string;
  itemIds?: string[];
}

export interface NotificationCleanup {
  type:   "notification_cleanup";
  shopId?: string;
  olderThanDays: number;
}

export interface StaleReservationCleanup {
  type: "stale_reservation_cleanup";
}

export type OrderQueueJob        = OrderAutoCancel;
export type ReportQueueJob       = ReportGeneration;
export type InventoryQueueJob    = InventoryAlertSync;
export type MaintenanceQueueJob  = NotificationCleanup | StaleReservationCleanup;
