'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Landmark, Loader2, ReceiptText, RefreshCw, CreditCard,
  Smartphone, TrendingUp, Wallet, Clock, CheckCircle2, XCircle,
  ArrowDownCircle, ChevronLeft, ChevronRight, Banknote,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PlanFeatureGate } from '@/components/PlanFeatureGate';
import { formatPKR } from '@/src/features/home/utils/currency';
import PayoutRequestForm from '@/src/features/payments/components/PayoutRequestForm';
import { paymentService } from '@/src/features/payments/services/paymentService';
import type { PaymentTransaction, PaymentSummary, PayoutRecord } from '@/src/features/payments/types';

type Tab = 'balance' | 'transactions';
type TxFilter = 'all' | 'jazzcash' | 'easypaisa';

// ── Status helpers ────────────────────────────────────────────────────────────

const TX_BADGE: Record<string, string> = {
  pending:            'bg-amber-500/10 text-amber-700 border-amber-500/20',
  processing:         'bg-blue-500/10 text-blue-700 border-blue-500/20',
  succeeded:          'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
  failed:             'bg-red-500/10 text-red-700 border-red-500/20',
  refunded:           'bg-purple-500/10 text-purple-700 border-purple-500/20',
  partially_refunded: 'bg-purple-500/10 text-purple-700 border-purple-500/20',
};
const TX_LABEL: Record<string, string> = {
  pending:'Pending', processing:'Processing', succeeded:'Paid',
  failed:'Failed', refunded:'Refunded', partially_refunded:'Part. Refunded',
};
const PO_BADGE: Record<string, string> = {
  pending:   'bg-amber-500/10 text-amber-700 border-amber-500/20',
  processing:'bg-blue-500/10 text-blue-700 border-blue-500/20',
  completed: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
  failed:    'bg-red-500/10 text-red-700 border-red-500/20',
  cancelled: 'bg-muted text-muted-foreground border-border',
};
const PO_LABEL: Record<string, string> = {
  pending:'Under Review', processing:'Processing', completed:'Transferred',
  failed:'Failed', cancelled:'Rejected',
};

function StatusBadge({ status, map, labels }: { status: string; map: Record<string, string>; labels: Record<string, string> }) {
  return (
    <span className={`rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase tracking-tight ${map[status] ?? 'bg-muted text-muted-foreground border-border'}`}>
      {labels[status] ?? status}
    </span>
  );
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ── Pagination ────────────────────────────────────────────────────────────────

type PageMeta = { total: number; limit: number; offset: number };

function Pagination({ meta, onPage, loading }: { meta: PageMeta; onPage: (o: number) => void; loading?: boolean }) {
  const page  = Math.floor(meta.offset / meta.limit) + 1;
  const total = Math.ceil(meta.total / meta.limit);
  if (total <= 1) return null;
  return (
    <div className="flex items-center justify-between pt-3 border-t border-border">
      <p className="text-[10px] text-muted-foreground">
        {meta.offset + 1}–{Math.min(meta.offset + meta.limit, meta.total)} of {meta.total}
      </p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" className="h-7 w-7 p-0"
          disabled={page <= 1 || loading} onClick={() => onPage(meta.offset - meta.limit)}>
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
        <span className="text-xs font-bold text-foreground">{page} / {total}</span>
        <Button variant="outline" size="sm" className="h-7 w-7 p-0"
          disabled={page >= total || loading} onClick={() => onPage(meta.offset + meta.limit)}>
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

// ── Revenue Breakdown ─────────────────────────────────────────────────────────

type Breakdown = { cod: { revenue: number; count: number }; jazzcash: { revenue: number; count: number }; easypaisa: { revenue: number; count: number } };

function RevenueBreakdown() {
  const [data, setData] = useState<Breakdown | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/v1/owner/payments/revenue-breakdown', { credentials: 'include' })
      .then((r) => r.json())
      .then((j) => setData(j.data ?? null))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  const cards = [
    { key: 'cod',       label: 'Cash on Delivery', icon: Banknote,   color: 'text-amber-600',   bg: 'bg-amber-500/10' },
    { key: 'jazzcash',  label: 'JazzCash',          icon: Smartphone, color: 'text-violet-600',  bg: 'bg-violet-500/10' },
    { key: 'easypaisa', label: 'EasyPaisa',          icon: Smartphone, color: 'text-emerald-600', bg: 'bg-emerald-500/10' },
  ] as const;

  if (loading) return <div className="flex justify-center py-4"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>;
  if (!data) return null;

  return (
    <div className="space-y-2">
      <h3 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground px-1">Revenue by Payment Type</h3>
      <div className="grid grid-cols-3 gap-3">
        {cards.map(({ key, label, icon: Icon, color, bg }) => {
          const entry = data[key];
          return (
            <article key={key} className="rounded-2xl border border-border bg-card p-4 space-y-2 transition-all hover:shadow-sm">
              <div className="flex items-center gap-2">
                <div className={`rounded-xl p-1.5 ${bg}`}>
                  <Icon className={`h-3.5 w-3.5 ${color}`} />
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{label}</span>
              </div>
              <p className={`text-xl font-bold tabular-nums ${color}`}>{formatPKR(entry.revenue)}</p>
              <p className="text-[11px] font-medium text-muted-foreground">{entry.count} orders</p>
            </article>
          );
        })}
      </div>
    </div>
  );
}

// ── Summary Card ──────────────────────────────────────────────────────────────

function SummaryCard({ label, value, sub, icon: Icon, accent }: {
  label: string; value: string; sub?: string; icon: React.ElementType; accent?: string;
}) {
  const iconClass = accent ?? 'bg-muted text-muted-foreground';
  const valueClass = accent ? 'text-emerald-500' : 'text-foreground';
  return (
    <article className="group rounded-2xl border border-border bg-card p-5 transition-all hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-1 min-w-0">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground truncate">{label}</p>
          <p className={`text-2xl font-bold tracking-tight tabular-nums ${valueClass}`}>{value}</p>
          {sub && <p className="text-[11px] font-medium text-muted-foreground mt-0.5">{sub}</p>}
        </div>
        <div className={`shrink-0 rounded-xl p-2.5 transition-transform group-hover:scale-105 ${iconClass}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </article>
  );
}

// ── Transactions Tab ──────────────────────────────────────────────────────────

const PAGE_SIZE = 15;

function TransactionsTab() {
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [loading, setLoading]           = useState(true);
  const [meta, setMeta]                 = useState<PageMeta>({ total: 0, limit: PAGE_SIZE, offset: 0 });
  const [filter, setFilter]             = useState<TxFilter>('all');

  const load = useCallback(async (offset = 0, provider: TxFilter = 'all') => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
      if (provider !== 'all') params.set('provider', provider);
      const res  = await fetch(`/api/v1/owner/payments/transactions?${params}`, { credentials: 'include' });
      const json = await res.json();
      setTransactions(json.data ?? []);
      setMeta(json.meta ?? { total: (json.data ?? []).length, limit: PAGE_SIZE, offset });
    } catch {
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(0, filter); }, [load, filter]);

  const FILTERS: { key: TxFilter; label: string }[] = [
    { key: 'all',       label: 'All Online' },
    { key: 'jazzcash',  label: 'JazzCash' },
    { key: 'easypaisa', label: 'EasyPaisa' },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1 flex-wrap gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Filter:</span>
          {FILTERS.map((f) => (
            <button key={f.key} onClick={() => setFilter(f.key)}
              className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border transition-all ${
                filter === f.key
                  ? 'bg-foreground text-background border-foreground'
                  : 'bg-muted text-muted-foreground border-border hover:text-foreground'
              }`}>
              {f.label}
            </button>
          ))}
        </div>
        <Button variant="ghost" size="sm" className="text-[10px] font-black uppercase"
          onClick={() => load(meta.offset, filter)} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 mr-1 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
        {loading && transactions.length === 0 ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : transactions.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">
            No {filter === 'all' ? '' : filter + ' '}transactions yet
          </p>
        ) : (
          <>
            <div className="space-y-2">
              {transactions.map((tx) => (
                <div key={tx.id}
                  className="flex items-center justify-between rounded-xl border border-border bg-background p-4 hover:bg-accent/30 transition-colors">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-bold text-foreground truncate">
                      {tx.orderId ? `Order #${tx.orderId.slice(-6).toUpperCase()}` : tx.id.slice(0, 8)}
                    </p>
                    <p className="text-[10px] text-muted-foreground capitalize">
                      {tx.provider} · {formatPKR(tx.amount)} · {fmtDate(tx.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={tx.status} map={TX_BADGE} labels={TX_LABEL} />
                </div>
              ))}
            </div>
            <Pagination meta={meta} onPage={(o) => load(o, filter)} loading={loading} />
          </>
        )}
      </div>
    </div>
  );
}

// ── Payouts List ──────────────────────────────────────────────────────────────

function PayoutsList({ payouts, loading, meta, onPage }: {
  payouts: PayoutRecord[]; loading: boolean; meta: PageMeta; onPage: (o: number) => void;
}) {
  if (loading && payouts.length === 0) return (
    <div className="flex items-center justify-center py-8">
      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
    </div>
  );
  if (payouts.length === 0) return (
    <p className="text-sm text-muted-foreground text-center py-6">No withdrawal requests yet</p>
  );

  const icon = (status: string) => {
    if (status === 'completed') return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />;
    if (status === 'failed' || status === 'cancelled') return <XCircle className="h-3.5 w-3.5 text-red-500" />;
    return <Clock className="h-3.5 w-3.5 text-amber-500" />;
  };
  const isWallet = (bankName: string) => bankName === 'JazzCash' || bankName === 'EasyPaisa';

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {payouts.map((po) => (
          <div key={po.id}
            className="flex items-start justify-between rounded-xl border border-border bg-background p-4 hover:bg-accent/30 transition-colors gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="mt-0.5">{icon(po.status)}</div>
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-bold text-foreground">{formatPKR(po.amount)}</p>
                <p className="text-[10px] text-muted-foreground">
                  {isWallet(po.bankName)
                    ? <><Smartphone className="inline h-3 w-3 mr-0.5" />{po.bankName} · {po.bankAccountNumber}</>
                    : <><Landmark className="inline h-3 w-3 mr-0.5" />{po.bankName} · ···{po.bankAccountNumber?.slice(-4)}</>
                  }
                </p>
                <p className="text-[10px] text-muted-foreground">{fmtDate(po.createdAt)}</p>
                {po.notes && (
                  <p className="text-[10px] text-amber-700 bg-amber-500/10 rounded px-1.5 py-0.5 inline-block">{po.notes}</p>
                )}
                {po.processorRef && (
                  <p className="text-[10px] font-mono text-muted-foreground">Ref: {po.processorRef}</p>
                )}
              </div>
            </div>
            <StatusBadge status={po.status} map={PO_BADGE} labels={PO_LABEL} />
          </div>
        ))}
      </div>
      <Pagination meta={meta} onPage={onPage} loading={loading} />
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function PaymentsDashboardPage() {
  const [activeTab, setActiveTab] = useState<Tab>('balance');

  const [summary, setSummary]               = useState<PaymentSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [payouts, setPayouts]               = useState<PayoutRecord[]>([]);
  const [payoutsLoading, setPayoutsLoading] = useState(false);
  const [payoutsMeta, setPayoutsMeta]       = useState<PageMeta>({ total: 0, limit: PAGE_SIZE, offset: 0 });

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    try { setSummary(await paymentService.getPaymentSummary()); }
    catch { setSummary(null); }
    finally { setSummaryLoading(false); }
  }, []);

  const loadPayouts = useCallback(async (offset = 0) => {
    setPayoutsLoading(true);
    try {
      const res  = await fetch(`/api/v1/owner/payments/payouts?limit=${PAGE_SIZE}&offset=${offset}`, { credentials: 'include' });
      const json = await res.json();
      setPayouts(json.data ?? []);
      setPayoutsMeta(json.meta ?? { total: (json.data ?? []).length, limit: PAGE_SIZE, offset });
    } catch {
      setPayouts([]);
    } finally {
      setPayoutsLoading(false);
    }
  }, []);

  useEffect(() => { loadSummary(); }, [loadSummary]);
  useEffect(() => { if (activeTab === 'balance') loadPayouts(); }, [activeTab, loadPayouts]);

  const tabs: Array<{ key: Tab; label: string; icon: React.ElementType }> = [
    { key: 'balance',      label: 'Balance & Withdraw', icon: Wallet },
    { key: 'transactions', label: 'Online Transactions', icon: ReceiptText },
  ];

  return (
    <PlanFeatureGate feature="onlinePayments" fallback={
      <div className="mx-auto max-w-lg py-20 text-center">
        <CreditCard className="mx-auto h-12 w-12 text-muted-foreground/40" />
        <h2 className="mt-4 text-xl font-bold">Not Available on Your Plan</h2>
        <p className="mt-2 text-sm text-muted-foreground">Upgrade to enable online payments.</p>
      </div>
    }>
      <div className="space-y-6 pb-10">
        {/* Header */}
        <header className="flex flex-col gap-2 px-1">
          <p className="text-xs font-black uppercase tracking-wider text-primary flex items-center gap-2">
            <CreditCard className="h-4 w-4" /> Payments
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold sm:font-black tracking-tight text-foreground">
            Payments & Earnings
          </h1>
          <p className="text-sm font-medium text-muted-foreground max-w-lg">
            Customer payments collect in your platform balance. Withdraw to your bank or mobile wallet anytime.
          </p>
        </header>

        {/* Tabs */}
        <div className="flex gap-1 rounded-xl border border-border bg-muted p-1 overflow-x-auto w-fit" role="tablist">
          {tabs.map(({ key, label, icon: Icon }) => (
            <button key={key} role="tab" aria-selected={activeTab === key} onClick={() => setActiveTab(key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                activeTab === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}>
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>

        {/* ─── BALANCE TAB ─── */}
        {activeTab === 'balance' && (
          <div className="space-y-6">
            {/* Summary cards */}
            {summaryLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : summary ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <SummaryCard label="Available Balance" value={formatPKR(summary.availableBalance)}
                  sub="Ready to withdraw" icon={Wallet} accent="bg-emerald-500/10 text-emerald-600" />
                <SummaryCard label="Total Online Revenue" value={formatPKR(summary.totalRevenue)}
                  sub={`${summary.transactionCount} transactions`} icon={TrendingUp} />
                <SummaryCard label="Platform Fee" value={formatPKR(summary.platformCommission ?? 0)}
                  sub="2.2% commission" icon={ArrowDownCircle} />
                <SummaryCard label="Total Withdrawn" value={formatPKR(summary.totalPayouts)}
                  sub={summary.pendingPayouts > 0 ? `+ ${formatPKR(summary.pendingPayouts)} pending` : 'settled'}
                  icon={Landmark} />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">Could not load balance</p>
            )}

            {/* Revenue breakdown by payment type */}
            <RevenueBreakdown />

            {/* Withdraw card */}
            <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <h3 className="text-sm font-bold text-foreground">Request Withdrawal</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Choose bank transfer or mobile wallet. Admin processes within 1–2 business days.
                  </p>
                </div>
                <PayoutRequestForm availableBalance={summary?.availableBalance ?? 0}
                  onSuccess={() => { loadSummary(); loadPayouts(); }} />
              </div>
            </div>

            {/* Withdrawal history */}
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground">
                  Withdrawal History
                </h3>
                <Button variant="ghost" size="sm" className="text-[10px] font-black uppercase"
                  onClick={() => loadPayouts(payoutsMeta.offset)} disabled={payoutsLoading}>
                  <RefreshCw className={`h-3.5 w-3.5 mr-1 ${payoutsLoading ? 'animate-spin' : ''}`} /> Refresh
                </Button>
              </div>
              <div className="rounded-2xl border border-border bg-card p-5">
                <PayoutsList payouts={payouts} loading={payoutsLoading}
                  meta={payoutsMeta} onPage={loadPayouts} />
              </div>
            </div>
          </div>
        )}

        {/* ─── TRANSACTIONS TAB ─── */}
        {activeTab === 'transactions' && <TransactionsTab />}
      </div>
    </PlanFeatureGate>
  );
}
