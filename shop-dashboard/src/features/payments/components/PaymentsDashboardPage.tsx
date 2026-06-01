'use client';

import { useState, useEffect, useCallback } from 'react';
import { Landmark, Wallet, Loader2, ReceiptText, CircleAlert, RefreshCw, CreditCard, Smartphone, ArrowRightFromLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PlanFeatureGate } from '@/components/PlanFeatureGate';
import { formatPKR } from '@/src/features/home/utils/currency';
import GatewayManagementCards from '@/src/features/payments/components/GatewayManagementCards';
import { paymentService } from '@/src/features/payments/services/paymentService';
import type { PaymentTransaction } from '@/src/features/payments/types';

type Tab = 'gateways' | 'transactions';

const STATUS_BADGE: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-700 border-amber-500/20',
  processing: 'bg-blue-500/10 text-blue-700 border-blue-500/20',
  succeeded: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
  failed: 'bg-red-500/10 text-red-700 border-red-500/20',
  refunded: 'bg-purple-500/10 text-purple-700 border-purple-500/20',
  partially_refunded: 'bg-purple-500/10 text-purple-700 border-purple-500/20',
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  processing: 'Processing',
  succeeded: 'Succeeded',
  failed: 'Failed',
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
      {transactions.slice(0, 20).map((tx) => (
          <div key={tx.id} className="flex items-center justify-between rounded-xl border border-border bg-background p-4 transition-colors hover:bg-accent/30">
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-bold text-foreground truncate" title={tx.id}>{tx.orderId ? `Order #${tx.orderId.slice(-6).toUpperCase()}` : tx.id.slice(0, 8)}</p>
              <p className="text-[10px] text-muted-foreground capitalize">{tx.provider} &middot; Rs. {Number(tx.amount).toLocaleString()} &middot; {formatDate(tx.createdAt)}</p>
          </div>
          <div className="text-right shrink-0 ml-4">
            <StatusBadge status={tx.status} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function PaymentsDashboardPage() {
  const [activeTab, setActiveTab] = useState<Tab>('gateways');

  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [txLoading, setTxLoading] = useState(false);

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

  useEffect(() => { if (activeTab === 'transactions') loadTransactions(); }, [activeTab, loadTransactions]);

  const tabs = [
    { key: 'gateways' as Tab, label: 'Payment Gateways', icon: Smartphone },
    { key: 'transactions' as Tab, label: 'Transactions', icon: ReceiptText },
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
          <Smartphone className="h-4 w-4" /> Payments
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold sm:font-black tracking-tight text-foreground">
          Payment Gateways
        </h1>
        <p className="text-sm font-medium text-muted-foreground max-w-lg">
          Connect your own JazzCash or EasyPaisa merchant account. Customer payments go directly to your account.
        </p>
      </header>

      {/* Tab Navigation */}
      <div className="flex gap-1 rounded-xl border border-border bg-muted p-1 overflow-x-auto w-fit" role="tablist" aria-label="Payment sections">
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

      {/* ─── GATEWAYS TAB ─── */}
      {activeTab === 'gateways' && (
        <div id="panel-gateways" role="tabpanel" className="space-y-4">
          <div className="rounded-2xl border border-primary/20 bg-primary/[0.03] p-5 flex items-start gap-3">
            <ArrowRightFromLine className="h-5 w-5 text-primary mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-bold text-foreground">Direct payments to your account</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                You enter your own JazzCash/EasyPaisa merchant credentials. When a customer pays, 
                the money goes straight to your merchant account &mdash; we never hold or process your funds.
                No withdrawal needed.
              </p>
            </div>
          </div>
          <GatewayManagementCards />
        </div>
      )}

      {/* ─── TRANSACTIONS TAB ─── */}
      {activeTab === 'transactions' && (
        <div id="panel-transactions" role="tabpanel" className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground">Recent Transactions</h3>
            <Button variant="ghost" size="sm" className="text-[10px] font-black uppercase" onClick={loadTransactions} disabled={txLoading}>
              <RefreshCw className={`h-3.5 w-3.5 mr-1 ${txLoading ? 'animate-spin' : ''}`} />Refresh
            </Button>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5" role="status" aria-live="polite">
            <RecentTransactions transactions={transactions} loading={txLoading} />
          </div>
        </div>
      )}
    </div>
    </PlanFeatureGate>
  );
}
