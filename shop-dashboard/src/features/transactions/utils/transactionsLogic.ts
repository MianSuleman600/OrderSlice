import { DateRange, TransactionFilters, TransactionMethod, TransactionRecord } from '@/src/features/transactions/types';

const DAY_MS = 24 * 60 * 60 * 1000;

function withinRange(dateIso: string, range: DateRange): boolean {
  if (range === 'all') return true;

  const now = new Date();
  const current = new Date(dateIso);
  const diffDays = (now.getTime() - current.getTime()) / DAY_MS;

  if (range === 'today') {
    return now.toDateString() === current.toDateString();
  }
  if (range === 'last7') return diffDays <= 7;
  if (range === 'last30') return diffDays <= 30;
  if (range === 'thisMonth') {
    return now.getMonth() === current.getMonth() && now.getFullYear() === current.getFullYear();
  }

  return true;
}

export function getFilteredTransactions(records: TransactionRecord[], filters: TransactionFilters) {
  const search = filters.search.trim().toLowerCase();

  return records.filter((record) => {
    if (filters.status !== 'all' && record.status !== filters.status) return false;
    if (filters.method !== 'all' && record.method !== filters.method) return false;
    if (!withinRange(record.dateIso, filters.dateRange)) return false;

    if (!search) return true;

    return (
      record.id.toLowerCase().includes(search) ||
      record.orderId.toLowerCase().includes(search) ||
      record.customer.toLowerCase().includes(search)
    );
  });
}

export function getTransactionStats(records: TransactionRecord[]) {
  const totalVolume = records.reduce((acc, item) => acc + item.grossAmount, 0);
  const netSettled = records
    .filter((item) => item.status === 'completed')
    .reduce((acc, item) => acc + item.netAmount, 0);
  const pendingAmount = records
    .filter((item) => item.status === 'pending')
    .reduce((acc, item) => acc + item.grossAmount, 0);
  const failedCount = records.filter((item) => item.status === 'failed').length;
  const successCount = records.filter((item) => item.status === 'completed').length;
  const successRate = records.length ? Math.round((successCount / records.length) * 100) : 0;

  return {
    totalVolume,
    netSettled,
    pendingAmount,
    failedCount,
    successRate,
  };
}

export function getMethodBreakdown(records: TransactionRecord[]) {
  const grouped = new Map<TransactionMethod, { count: number; total: number }>();

  for (const record of records) {
    const current = grouped.get(record.method) ?? { count: 0, total: 0 };
    current.count += 1;
    current.total += record.grossAmount;
    grouped.set(record.method, current);
  }

  return Array.from(grouped.entries())
    .map(([method, value]) => ({ method, ...value }))
    .sort((a, b) => b.total - a.total);
}

export function toTransactionCsv(records: TransactionRecord[]): string {
  const headers = [
    'Transaction ID',
    'Order ID',
    'Customer',
    'Date',
    'Method',
    'Kind',
    'Status',
    'Gross Amount',
    'Processing Fee',
    'Net Amount',
  ];

  const rows = records.map((record) => [
    record.id,
    record.orderId,
    record.customer,
    record.dateIso,
    record.method,
    record.kind,
    record.status,
    String(record.grossAmount),
    String(record.processingFee),
    String(record.netAmount),
  ]);

  // Quote AND neutralise spreadsheet formula injection (leading =,+,-,@).
  const csvCell = (value: unknown): string => {
    const s = String(value);
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  return [headers, ...rows]
    .map((row) => row.map(csvCell).join(','))
    .join('\n');
}
