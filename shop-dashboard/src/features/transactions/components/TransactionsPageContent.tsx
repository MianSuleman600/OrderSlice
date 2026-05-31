'use client';

import { type ElementType, useMemo, useState } from 'react';
import { ArrowDownToLine, CircleAlert, Clock3, HandCoins, Layers2, RotateCcw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatPKR } from '@/src/features/home/utils/currency';
import { useTransactionsHub } from '@/src/features/transactions/hooks/useTransactions';
import { getFilteredTransactions, getTransactionStats, toTransactionCsv } from '@/src/features/transactions/utils/transactionsLogic';
import { ProductionLevel, TransactionFilters, TransactionMethod, TransactionRecord, TransactionStatus } from '@/src/features/transactions/types';

const STATUS_OPTIONS: Array<{ value: 'all' | TransactionStatus; label: string }> = [
  { value: 'all', label: 'All statuses' },
  { value: 'completed', label: 'Completed' },
  { value: 'pending', label: 'Pending' },
  { value: 'failed', label: 'Failed' },
  { value: 'refunded', label: 'Refunded' },
];

const METHOD_OPTIONS: Array<{ value: 'all' | TransactionMethod; label: string }> = [
  { value: 'all', label: 'All methods' },
  { value: 'card', label: 'Card' },
  { value: 'cash', label: 'Cash' },
  { value: 'wallet', label: 'Wallet' },
  { value: 'bank-transfer', label: 'Bank Transfer' },
];

const DATE_OPTIONS: Array<{ value: TransactionFilters['dateRange']; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: 'last7', label: 'Last 7 days' },
  { value: 'last30', label: 'Last 30 days' },
  { value: 'thisMonth', label: 'This month' },
  { value: 'all', label: 'All' },
];

const STATUS_PILL: Record<TransactionStatus, string> = {
  completed: 'bg-primary/10 text-primary border-primary/20',
  pending: 'bg-tertiary text-tertiary-foreground border-border',
  failed: 'bg-destructive/10 text-destructive border-destructive/20',
  refunded: 'bg-muted text-muted-foreground border-border',
};

const isStatusFilter = (value: string): value is TransactionFilters['status'] =>
  STATUS_OPTIONS.some((option) => option.value === value);

const isDateRange = (value: string): value is TransactionFilters['dateRange'] =>
  DATE_OPTIONS.some((option) => option.value === value);

const isMethodFilter = (value: string): value is TransactionFilters['method'] =>
  METHOD_OPTIONS.some((option) => option.value === value);

function toDisplayMethod(method: TransactionMethod) {
  return method === 'bank-transfer' ? 'Bank Transfer' : method.charAt(0).toUpperCase() + method.slice(1);
}

function toDisplayKind(kind: TransactionRecord['kind']) {
  return kind.split('-').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
}

function saveCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function StatCard({ label, value, helper, icon: Icon, variant = 'default' }: { label: string; value: string; helper: string; icon: ElementType; variant?: 'default' | 'primary' }) {
  const iconClasses = variant === 'primary' ? 'bg-primary text-primary-foreground' : 'bg-tertiary text-tertiary-foreground';

  return (
    <article className="group rounded-2xl border border-border bg-card p-5 transition-all hover:shadow-md">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold tracking-tight text-foreground">{value}</p>
          <p className="text-[11px] font-medium text-muted-foreground">{helper}</p>
        </div>
        <div className={`rounded-xl p-2.5 ${iconClasses}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </article>
  );
}

function TransactionCards({ transactions }: { transactions: TransactionRecord[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:hidden">
      {transactions.map((transaction) => (
        <article key={transaction.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm transition-transform active:scale-[0.99]">
          <div className="mb-3 flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
                {transaction.customer.substring(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">{transaction.id}</p>
                <p className="text-[10px] font-bold uppercase text-muted-foreground">{transaction.orderId}</p>
              </div>
            </div>
            <span className={`rounded-lg border px-2 py-1 text-[10px] font-black uppercase tracking-tight ${STATUS_PILL[transaction.status]}`}>
              {transaction.status}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase text-muted-foreground">Method</p>
              <p className="text-xs font-semibold text-foreground">{toDisplayMethod(transaction.method)}</p>
            </div>
            <div className="space-y-1 text-right">
              <p className="text-[10px] font-bold uppercase text-muted-foreground">Net Amount</p>
              <p className="text-sm font-black text-foreground">{formatPKR(transaction.netAmount)}</p>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

function TransactionTable({ transactions }: { transactions: TransactionRecord[] }) {
  return (
    <div className="hidden overflow-hidden rounded-2xl border border-border bg-card shadow-sm md:block">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px]">
          <thead>
            <tr className="border-b border-border bg-muted/50 text-left text-[10px] font-black uppercase tracking-widest text-muted-foreground">
              <th className="px-6 py-4">Ref / Order</th>
              <th className="px-6 py-4">Customer</th>
              <th className="px-6 py-4">Method & Type</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4 text-right">Gross</th>
              <th className="px-6 py-4 text-right">Fee</th>
              <th className="px-6 py-4 text-right">Net</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {transactions.map((transaction) => (
              <tr key={transaction.id} className="group transition-colors hover:bg-accent/50">
                <td className="px-6 py-4">
                  <p className="text-sm font-bold text-foreground">{transaction.id}</p>
                  <p className="text-[10px] font-medium text-muted-foreground">{transaction.orderId}</p>
                </td>
                <td className="px-6 py-4 text-sm font-medium text-foreground">{transaction.customer}</td>
                <td className="px-6 py-4">
                  <p className="text-sm font-medium text-foreground">{toDisplayMethod(transaction.method)}</p>
                  <p className="text-[10px] text-muted-foreground">{toDisplayKind(transaction.kind)}</p>
                </td>
                <td className="px-6 py-4">
                  <span className={`rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase tracking-tight ${STATUS_PILL[transaction.status]}`}>
                    {transaction.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-right text-sm font-medium text-muted-foreground">{formatPKR(transaction.grossAmount)}</td>
                <td className="px-6 py-4 text-right text-sm font-medium text-destructive">{formatPKR(transaction.processingFee)}</td>
                <td className="px-6 py-4 text-right text-sm font-black text-foreground">{formatPKR(transaction.netAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LevelSelector({ value, onChange }: { value: ProductionLevel; onChange: (next: ProductionLevel) => void }) {
  return (
    <div className="inline-flex w-full rounded-xl border border-border bg-muted p-1 font-bold sm:w-auto" role="radiogroup" aria-label="Data level">
      <button
        type="button"
        role="radio"
        aria-checked={value === 'ops'}
        onClick={() => onChange('ops')}
        className={`flex-1 rounded-lg px-4 py-2 text-[11px] uppercase tracking-wider transition-all sm:flex-none ${value === 'ops' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
      >
        Operations
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={value === 'audit'}
        onClick={() => onChange('audit')}
        className={`flex-1 rounded-lg px-4 py-2 text-[11px] uppercase tracking-wider transition-all sm:flex-none ${value === 'audit' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
      >
        Audit
      </button>
    </div>
  );
}

export function TransactionsPageContent() {
  const [filters, setFilters] = useState<TransactionFilters>({
    search: '',
    method: 'all',
    status: 'all',
    dateRange: 'last30',
    productionLevel: 'ops',
  });
  const { data, isLoading, isError } = useTransactionsHub();

  const sourceTransactions = data?.transactions ?? [];
  const filtered = useMemo(() => getFilteredTransactions(sourceTransactions, filters), [sourceTransactions, filters]);
  const levelScopedTransactions = useMemo(() => {
    if (filters.productionLevel === 'audit') return filtered;
    return filtered.filter((item) => item.kind === 'order-payment' || item.kind === 'payout');
  }, [filtered, filters.productionLevel]);

  const stats = useMemo(() => getTransactionStats(levelScopedTransactions), [levelScopedTransactions]);

return (
    <section className="space-y-4 sm:space-y-6 pb-10">
      <header className="flex flex-col gap-4 sm:gap-6 px-1 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <p className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-primary">
            <Layers2 className="h-4 w-4" /> Transactions
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold sm:font-black tracking-tight text-foreground">Finance Hub</h1>
          <p className="max-w-xl text-sm font-medium text-muted-foreground">
            {filters.productionLevel === 'ops'
              ? 'Operations view: tracking live payment flows.'
              : 'Audit view: full financial ledger.'}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <LevelSelector value={filters.productionLevel} onChange={(level) => setFilters((prev) => ({ ...prev, productionLevel: level }))} />
          <Button
            variant="secondary"
            size="sm"
            className="h-10 sm:h-11 rounded-lg sm:rounded-xl font-bold"
            onClick={() => saveCsv(`transactions-${new Date().toISOString().slice(0, 10)}.csv`, toTransactionCsv(levelScopedTransactions))}
          >
            <ArrowDownToLine className="mr-2 h-4 w-4" /> Export
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Volume" value={formatPKR(stats.totalVolume)} helper="Gross Transactional Value" icon={HandCoins} variant="primary" />
        <StatCard label="Settled" value={formatPKR(stats.netSettled)} helper="Ready for Withdrawal" icon={ArrowDownToLine} variant="primary" />
        <StatCard label="In Transit" value={formatPKR(stats.pendingAmount)} helper="Locked/Awaiting Verification" icon={Clock3} variant="primary" />
        <StatCard label="Health" value={`${stats.successRate}%`} helper={`${stats.failedCount} Failed Transactions`} icon={CircleAlert} variant="primary" />
      </div>

      <div className="space-y-6 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12">
          <div className="space-y-1.5 xl:col-span-4">
            <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Live Search</span>
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={filters.search}
                onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value }))}
                placeholder="Order ID or Customer..."
                aria-label="Search transactions"
                className="h-12 w-full rounded-xl border border-border bg-background pl-10 pr-4 text-sm font-medium outline-none transition-all focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:col-span-6 xl:grid-cols-3">
            <div className="space-y-1.5">
              <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Method</span>
              <select
                value={filters.method}
                onChange={(event) => {
                  const next = event.target.value;
                  if (!isMethodFilter(next)) return;
                  setFilters((prev) => ({ ...prev, method: next }));
                }}
                aria-label="Filter by payment method"
                className="h-12 w-full appearance-none rounded-xl border border-border bg-background px-3 text-sm font-bold outline-none focus:ring-2 focus:ring-primary/20"
              >
                {METHOD_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Status</span>
              <select
                value={filters.status}
                onChange={(event) => {
                  const next = event.target.value;
                  if (!isStatusFilter(next)) return;
                  setFilters((prev) => ({ ...prev, status: next }));
                }}
                aria-label="Filter by transaction status"
                className="h-12 w-full appearance-none rounded-xl border border-border bg-background px-3 text-sm font-bold outline-none focus:ring-2 focus:ring-primary/20"
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <span className="ml-1 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Time Range</span>
              <select
                value={filters.dateRange}
                onChange={(event) => {
                  const next = event.target.value;
                  if (!isDateRange(next)) return;
                  setFilters((prev) => ({ ...prev, dateRange: next }));
                }}
                aria-label="Filter by time range"
                className="h-12 w-full appearance-none rounded-xl border border-border bg-background px-3 text-sm font-bold outline-none focus:ring-2 focus:ring-primary/20"
              >
                {DATE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col justify-end xl:col-span-2">
            <Button
              variant="outline"
              className="h-12 w-full gap-2 rounded-xl border-dashed border-border font-bold text-muted-foreground transition-all hover:border-primary hover:text-primary"
              onClick={() => setFilters((prev) => ({ ...prev, search: '', method: 'all', status: 'all', dateRange: 'last30' }))}
            >
              <RotateCcw className="h-4 w-4" /> Reset
            </Button>
          </div>
        </div>

        <div className="pt-2">
          {isLoading ? (
            <div className="py-12 text-center text-sm font-medium text-muted-foreground">Loading transactions...</div>
          ) : isError ? (
            <div className="py-12 text-center text-sm font-medium text-destructive">Unable to load transactions.</div>
          ) : (
            <>
              <TransactionCards transactions={levelScopedTransactions} />
              <TransactionTable transactions={levelScopedTransactions} />

              {levelScopedTransactions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Search className="h-8 w-8" />
                  </div>
                  <p className="font-bold text-foreground">No results found</p>
                  <p className="text-sm text-muted-foreground">Try adjusting your filters or search term.</p>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
