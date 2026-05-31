export type TransactionStatus = 'completed' | 'pending' | 'failed' | 'refunded';
export type TransactionMethod = 'card' | 'cash' | 'wallet' | 'bank-transfer';
export type TransactionKind = 'order-payment' | 'payout' | 'adjustment' | 'chargeback';
export type DateRange = 'today' | 'last7' | 'last30' | 'thisMonth' | 'all';
export type ProductionLevel = 'ops' | 'audit';

export interface TransactionRecord {
  id: string;
  orderId: string;
  customer: string;
  dateIso: string;
  method: TransactionMethod;
  kind: TransactionKind;
  status: TransactionStatus;
  grossAmount: number;
  processingFee: number;
  netAmount: number;
}

export interface TransactionFilters {
  search: string;
  method: 'all' | TransactionMethod;
  status: 'all' | TransactionStatus;
  dateRange: DateRange;
  productionLevel: ProductionLevel;
}
