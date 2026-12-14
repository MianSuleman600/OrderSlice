// src/types/api.ts
//
// Canonical frontend types that mirror backend response shapes.
// Every hook references these types — never inline ad-hoc shapes.

// ---------------------------------------------------------------------------
// API envelope
// ---------------------------------------------------------------------------

export type ApiResponse<T> = { success: true; data: T; message?: string };
export type ApiError = { success: false; error: { message: string; code?: string } };

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

export type ShopHealthRow = {
  shopId: string;
  shopName: string;
  status: string;
  isAcceptingOrders: boolean;
  todaysOrders: number;
  liveOrders: number;
  stuckOrders: number;
  lowStockAlerts: number;
  successRate: number;
};

export type OverviewAlert = {
  id: string;
  shopId: string;
  shopName: string;
  type: 'stuck_order' | 'low_stock' | 'orders_paused';
  severity: 'medium' | 'high';
  status: 'open' | 'acknowledged' | 'resolved';
  title: string;
  message: string;
  href: string;
  sourceRefId?: string | null;
  sourceRefType?: string | null;
  firstTriggeredAt: string;
  lastTriggeredAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
};

export type OverviewData = {
  totalIncome: number;
  dailyIncome: number;
  totalLeads: number;
  activeShops: number;
  activeOperationalShops: number;
  pausedOrderIntakeShops: number;
  healthSummary: {
    shopsWithLowStock: number;
    shopsWithStuckOrders: number;
    stuckOrders: number;
    weekSuccessRate: number;
    weekCancellationRate: number;
  };
  shopHealth: ShopHealthRow[];
  alerts: OverviewAlert[];
};

export type IncomeChartPoint = {
  date: string;
  income: number;
};

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export type AdminOrderStatus =
  | 'new'
  | 'preparing'
  | 'out-for-delivery'
  | 'delayed'
  | 'completed'
  | 'cancelled'
  | 'rejected';

export type AdminOrder = {
  id: string;
  shopName: string;
  customer: string;
  total: number;
  status: AdminOrderStatus;
  placedAt: string;
  city: string;
};

// ---------------------------------------------------------------------------
// Finance
// ---------------------------------------------------------------------------

export type SettlementStatus = 'pending' | 'processing' | 'paid' | 'failed';

export type SettlementRecord = {
  id: string;
  period: string;
  shopName: string;
  totalAmount: number;
  orders: number;
  status: SettlementStatus;
};

export type HybridBillingTotals = {
  monthlyChargesPaisa: number;
  orderChargesPaisa: number;
  chargedPaisa: number;
  refundCreditsPaisa: number;
  collectedPaisa: number;
  outstandingPaisa: number;
  availableCreditPaisa: number;
};

export type HybridStatementEntry = {
  reference: string;
  type: 'monthly_charge' | 'order_charge' | 'payment' | 'payment_correction';
  at: string;
  amountPaisa: number;
  creditPaisa: number;
  correctionId: string | null;
  previousAmountPaisa: number | null;
  correctedAmountPaisa: number | null;
  reason: string | null;
};

export type FinanceHubData = {
  summary: {
    totalGrossSales: number;
    totalOrders: number;
    totalPendingPayouts: number;
    paidSettlements: number;
    activeSubscriptions: number;
  };
  settlements: SettlementRecord[];
  hybridBilling: {
    totals: HybridBillingTotals;
    shops: (HybridBillingTotals & { shopId: string; shopName: string })[];
  };
};

// ---------------------------------------------------------------------------
// Support
// ---------------------------------------------------------------------------

export type SupportPriority = 'low' | 'medium' | 'high';
export type SupportStatus = 'submitted' | 'in-review' | 'resolved';

export type SupportTicket = {
  id: string;
  subject: string;
  message: string;
  shopName: string;
  sentBy: string;
  priority: SupportPriority;
  status: SupportStatus;
  updatedAt: string;
};

export type SupportHubData = {
  stats: {
    open: number;
    inReview: number;
    critical: number;
    resolved: number;
  };
  tickets: SupportTicket[];
};

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

export type AdminReportStatus = 'ready' | 'processing' | 'failed';

export type AdminReportRecord = {
  id: string;
  title: string;
  scope: string;
  type: string;
  generatedAt: string;
  rows: number;
  status: AdminReportStatus;
  downloadType: 'shops' | 'leads' | 'orders' | 'finance' | 'subscriptions' | 'hybrid-billing' | 'hybrid-statement';
};

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export type AdminNotificationTarget =
  | { kind: 'order'; href: string }
  | { kind: 'shop'; href: string };

export type AdminNotification = {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'error' | 'success';
  createdAt: string;
  readAt: string | null;
  shopId?: string;
  shopName?: string;
  target: AdminNotificationTarget;
};

export type AdminNotificationApiRow = {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'error' | 'success';
  createdAt: string;
  readAt: string | null;
  referenceId: string | null;
  referenceType: string | null;
  shopId: string;
  shopName: string;
};

// ---------------------------------------------------------------------------
// Alerts (mutation responses)
// ---------------------------------------------------------------------------

export type AlertActionResponse = {
  id: string;
  status: 'open' | 'acknowledged' | 'resolved';
};

// ---------------------------------------------------------------------------
// Download type mapping for reports
// ---------------------------------------------------------------------------

export const DOWNLOAD_TYPE_BY_ID: Record<string, AdminReportRecord['downloadType']> = {
  'shops-registry': 'shops',
  'leads-pipeline': 'leads',
  'orders-monitor': 'orders',
  'finance-settlement': 'finance',
  'subscriptions-registry': 'subscriptions',
  'hybrid-billing': 'hybrid-billing',
};
