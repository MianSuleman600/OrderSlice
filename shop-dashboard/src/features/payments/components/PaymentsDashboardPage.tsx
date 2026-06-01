'use client';

import { useState, useEffect, useCallback } from 'react';
import { Landmark, Wallet, Loader2, HandCoins, ReceiptText, CircleAlert, RefreshCw, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PlanFeatureGate } from '@/components/PlanFeatureGate';
import { formatPKR } from '@/src/features/home/utils/currency';
import PayoutAccountSettings from '@/src/features/payments/components/PaymentSettingsPage';
import PayoutRequestForm from '@/src/features/payments/components/PayoutRequestForm';
import { paymentService } from '@/src/features/payments/services/paymentService';
import type { PaymentSummary, PayoutRecord, PaymentTransaction } from '@/src/features/payments/types';

type Tab = 'overview' | 'account' | 'history';

const STATUS_BADGE: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-700 border-amber-500/20',
  processing: 'bg-blue-500/10 text-blue-700 border-blue-500/20',
  completed: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
  succeeded: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
  failed: 'bg-red-500/10 text-red-700 border-red-500/20',
  cancelled: 'bg-muted text-muted-foreground border-border',
  refunded: 'bg-purple-500/10 text-purple-700 border-purple-500/20',
  partially_refunded: 'bg-purple-500/10 text-purple-700 border-purple-500/20',
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  processing: 'Processing',
  completed: 'Approved',
  succeeded: 'Succeeded',
  failed: 'Failed',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
  partially_refunded: 'Partially Refunded',
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' });
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase tracking-tight ${STATUS_BADGE[status] || 'bg-muted text-muted-foreground border-border'}`}>
      {STATUS_LABEL[status] || status}
    </span>
  );
}

function RecentTransactions({ transactions, loading }: { transactions: PaymentTransaction[]; loading: boolean }) {
  if (loading) {
    return <div className="flex items-center justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  }
  if (transactions.length === 0) {
    return <p className="text-sm text-muted-foreground text-center py-6">No transactions yet</p>;
  }
  return (
    <div className="space-y-2">
      {transactions.slice(0, 5).map((tx) => (
          <div key={tx.id} className="flex items-center justify-between rounded-xl border border-border bg-background p-4 transition-colors hover:bg-accent/30">
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-bold text-foreground truncate" title={tx.id}>{tx.orderId ? `Order #${tx.orderId.slice(-6).toUpperCase()}` : tx.id.slice(0, 8)}</p>
              <p className="text-[10px] text-muted-foreground capitalize">{tx.provider} &middot; {formatDate(tx.createdAt)}</p>
          </div>
          <div className="text-right shrink-0 ml-4">
            <p className="text-sm font-black text-foreground">{formatPKR(tx.amount)}</p>
            <StatusBadge status={tx.status} />
          </div>
        </div>
      ))}
    </div>
  );
}

function PayoutHistory({ payouts, loading }: { payouts: PayoutRecord[]; loading: boolean }) {
  if (loading) {
    return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }
  if (payouts.length === 0) {
    return (
      <div className="text-center py-12">
        <HandCoins className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
        <p className="font-bold text-foreground">No payouts yet</p>
        <p className="text-sm text-muted-foreground mt-1">Your payout history will appear here after you withdraw</p>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {payouts.map((p) => (
        <div key={p.id} className="flex items-center justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:bg-accent/30">
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-bold text-foreground">{formatPKR(p.amount)}</p>
            <p className="text-[10px] text-muted-foreground">{p.bankName} &middot; {formatDate(p.createdAt)}</p>
          </div>
          <StatusBadge status={p.status} />
        </div>
      ))}
    </div>
  );
}

export default function PaymentsDashboardPage() {
  const [activeTab, setActiveTab] = useState<Tab>('overview');

  const [summary, setSummary] = useState<PaymentSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState(false);

  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [txLoading, setTxLoading] = useState(false);

  const [payouts, setPayouts] = useState<PayoutRecord[]>([]);
  const [poLoading, setPoLoading] = useState(false);

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError(false);
    try {
      setSummary(await paymentService.getPaymentSummary());
    } catch {
      setSummaryError(true);
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    setTxLoading(true);
    try {
      setTransactions(await paymentService.listTransactions());
    } catch {
      setTransactions([]);
    } finally {
      setTxLoading(false);
    }
  }, []);

  const loadPayouts = useCallback(async () => {
    setPoLoading(true);
    try {
      setPayouts(await paymentService.listPayouts());
    } catch {
      setPayouts([]);
    } finally {
      setPoLoading(false);
    }
  }, []);

  useEffect(() => { loadSummary(); }, [loadSummary]);
  useEffect(() => { if (activeTab === 'overview') loadTransactions(); }, [activeTab, loadTransactions]);
  useEffect(() => { if (activeTab === 'history') loadPayouts(); }, [activeTab, loadPayouts]);

  const handlePayoutSuccess = useCallback(() => {
    loadSummary();
    loadPayouts();
  }, [loadSummary, loadPayouts]);

  const tabs = [
    { key: 'overview' as Tab, label: 'Overview', icon: ReceiptText },
    { key: 'account' as Tab, label: 'Payout Account', icon: Landmark },
    { key: 'history' as Tab, label: 'History', icon: Wallet },
  ];

  return (
    <PlanFeatureGate feature="onlinePayments" fallback={
      <div className="mx-auto max-w-lg py-20 text-center">
        <CreditCard className="mx-auto h-12 w-12 text-muted-foreground/40" />
        <h2 className="mt-4 text-xl font-bold">Not Available</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Online payments are not available on your current plan. Upgrade to enable this feature.
        </p>
      </div>
    }>
    <div className="space-y-6 pb-10">
      {/* Header */}
      <header className="flex flex-col gap-2 px-1">
        <p className="text-xs font-black uppercase tracking-wider text-primary flex items-center gap-2">
          <Landmark className="h-4 w-4" /> Payments
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold sm:font-black tracking-tight text-foreground">
          Payment Center
        </h1>
        <p className="text-sm font-medium text-muted-foreground max-w-lg">
          View your earnings, link your payout account, and withdraw funds
        </p>
      </header>

      {/* Tab Navigation */}
      <div className="flex gap-1 rounded-xl border border-border bg-muted p-1 overflow-x-auto" role="tablist" aria-label="Payment sections">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              role="tab"
              aria-selected={activeTab === tab.key}
              aria-controls={`panel-${tab.key}`}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                activeTab === tab.key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* ─── OVERVIEW TAB ─── */}
      {activeTab === 'overview' && (
        <div id="panel-overview" role="tabpanel" className="space-y-4">
          {summaryLoading ? (
            <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : summaryError ? (
            <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 dark:bg-red-950/20 p-6 text-center">
              <CircleAlert className="h-8 w-8 mx-auto text-red-500 mb-2" />
              <p className="font-bold text-red-700 dark:text-red-400">Failed to load data</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={loadSummary}><RefreshCw className="h-4 w-4 mr-1" /> Retry</Button>
            </div>
          ) : summary ? (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-2xl border border-border bg-card p-5">
                  <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Total Revenue</p>
                  <p className="text-2xl font-bold mt-1">{formatPKR(summary.totalRevenue)}</p>
                </div>
                <div className="rounded-2xl border border-border bg-card p-5">
                  <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Available Balance</p>
                  <p className="text-2xl font-bold mt-1 text-emerald-600">{formatPKR(summary.availableBalance)}</p>
                </div>
              </div>

              {/* Withdraw Section */}
              <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
                  <div>
                    <h3 className="text-sm font-bold text-foreground">Withdraw Funds</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Total revenue: <span className="font-bold">{formatPKR(summary.totalRevenue)}</span>
                      {summary.pendingPayouts > 0 && (
                        <> &middot; Pending: <span className="font-bold text-amber-600">{formatPKR(summary.pendingPayouts)}</span></>
                      )}
                    </p>
                  </div>
                </div>
                <PayoutRequestForm
                  onSuccess={handlePayoutSuccess}
                  availableBalance={summary.availableBalance}
                />
              </div>

              {/* Recent Transactions */}
              <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-foreground">Recent Transactions</h3>
                  <span className="text-xs text-muted-foreground">{summary.transactionCount} total</span>
                </div>
                <div role="status" aria-live="polite">
                <RecentTransactions transactions={transactions} loading={txLoading} />
              </div>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-border bg-card p-8 text-center">
              <ReceiptText className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
              <p className="font-bold text-foreground">No payment data yet</p>
              <p className="text-sm text-muted-foreground mt-1">Your earnings will appear here once orders start coming in</p>
            </div>
          )}
        </div>
      )}

      {/* ─── PAYOUT ACCOUNT TAB ─── */}
      {activeTab === 'account' && (
        <div id="panel-account" role="tabpanel">
          <PayoutAccountSettings />
        </div>
      )}

      {/* ─── HISTORY TAB ─── */}
      {activeTab === 'history' && (
        <div id="panel-history" role="tabpanel" className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground">Payout History</h3>
            <Button variant="ghost" size="sm" className="text-[10px] font-black uppercase" onClick={loadPayouts} disabled={poLoading}>
              <RefreshCw className={`h-3.5 w-3.5 mr-1 ${poLoading ? 'animate-spin' : ''}`} />Refresh
            </Button>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5" role="status" aria-live="polite">
            <PayoutHistory payouts={payouts} loading={poLoading} />
          </div>
        </div>
      )}
    </div>
    </PlanFeatureGate>
  );
}
