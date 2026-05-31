'use client';

import { useState, useEffect } from 'react';
import { CreditCard, HandCoins, ReceiptText, RotateCcw, Check, X, Clock3, Loader2, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import PageHeader from '@/components/admin/PageHeader';
import MetricCard from '@/components/admin/MetricCard';
import { apiGet, apiPost, extractApiError } from '@/lib/api';
import { formatCurrencyPKR } from '@/lib/formatters';
import { toast } from 'sonner';

type PaymentTransaction = {
  id: string;
  shopId: string;
  orderId?: string | null;
  provider: string;
  amount: number;
  currency: string;
  status: string;
  transactionId?: string | null;
  createdAt: string;
  shop?: { profile?: { shopName?: string } };
};

type PayoutRecord = {
  id: string;
  shopId: string;
  amount: number;
  bankAccountName: string;
  bankName: string;
  status: string;
  createdAt: string;
  processorRef?: string | null;
};

type Tab = 'transactions' | 'payouts';

const STATUS_STYLES: Record<string, string> = {
  succeeded: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
  pending: 'bg-amber-500/10 text-amber-700 border-amber-500/20',
  processing: 'bg-blue-500/10 text-blue-700 border-blue-500/20',
  failed: 'bg-destructive/10 text-destructive border-destructive/20',
  refunded: 'bg-purple-500/10 text-purple-700 border-purple-500/20',
  partially_refunded: 'bg-purple-500/10 text-purple-700 border-purple-500/20',
  completed: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
  cancelled: 'bg-muted text-muted-foreground border-border',
};

const STATUS_LABELS: Record<string, string> = {
  succeeded: 'Succeeded',
  pending: 'Pending',
  processing: 'Processing',
  failed: 'Failed',
  refunded: 'Refunded',
  partially_refunded: 'Partially Refunded',
  completed: 'Approved',
  cancelled: 'Cancelled',
};

export default function AdminPaymentsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('transactions');
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [payouts, setPayouts] = useState<PayoutRecord[]>([]);
  const [txLoading, setTxLoading] = useState(true);
  const [poLoading, setPoLoading] = useState(true);
  const [txError, setTxError] = useState(false);
  const [poError, setPoError] = useState(false);
  const [confirmPayoutId, setConfirmPayoutId] = useState<string | null>(null);

  useEffect(() => {
    apiGet<PaymentTransaction[]>('/payments/transactions')
      .then(setTransactions)
      .catch(() => { setTxError(true); setTransactions([]); })
      .finally(() => setTxLoading(false));

    apiGet<PayoutRecord[]>('/payments/payouts')
      .then(setPayouts)
      .catch(() => { setPoError(true); setPayouts([]); })
      .finally(() => setPoLoading(false));
  }, []);

  const handleProcessPayout = async (payoutId: string) => {
    try {
      await apiPost(`/payments/payouts/${payoutId}/process`);
      toast.success('Payout processed successfully');
      const updated = await apiGet<PayoutRecord[]>('/payments/payouts');
      setPayouts(updated);
    } catch (error) {
      toast.error(extractApiError(error));
    } finally {
      setConfirmPayoutId(null);
    }
  };

  const tabs: Array<{ key: Tab; label: string }> = [
    { key: 'transactions', label: 'Transactions' },
    { key: 'payouts', label: 'Payouts' },
  ];

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Payment Management"
        title="Platform Payments"
        description="Monitor all payment transactions and manage shop payouts across the platform."
      />

      <div className="flex gap-1 rounded-xl border border-border bg-muted p-1 w-fit">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all ${
              activeTab === tab.key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'transactions' && (
        <div className="space-y-4">
          {txLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : txError ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <TriangleAlert className="h-8 w-8 text-destructive" />
              <p className="text-sm font-medium text-destructive">Failed to load transactions</p>
              <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
                <RotateCcw className="h-3.5 w-3.5 mr-1" /> Retry
              </Button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[800px]">
                  <thead>
                    <tr className="border-b border-border bg-muted/30 text-left text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                      <th className="px-5 py-4">Transaction</th>
                      <th className="px-5 py-4">Shop</th>
                      <th className="px-5 py-4">Gateway</th>
                      <th className="px-5 py-4">Status</th>
                      <th className="px-5 py-4 text-right">Amount</th>
                      <th className="px-5 py-4 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {transactions.map((txn) => (
                      <tr key={txn.id} className="transition-colors hover:bg-accent/50">
                        <td className="px-5 py-4">
                          <p className="text-sm font-bold text-foreground" title={txn.id}>{txn.id.slice(0, 8)}...</p>
                          <p className="text-[10px] text-muted-foreground" title={txn.transactionId ?? ''}>{txn.transactionId?.slice(0, 16) ?? '-'}</p>
                        </td>
                        <td className="px-5 py-4 text-sm font-medium">{txn.shop?.profile?.shopName ?? txn.shopId.slice(0, 8)}</td>
                        <td className="px-5 py-4">
                          <Badge variant="outline" className="text-[10px] uppercase">{txn.provider}</Badge>
                        </td>
                        <td className="px-5 py-4">
                          <span className={`rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase tracking-tight ${STATUS_STYLES[txn.status] ?? 'bg-muted text-muted-foreground border-border'}`}>
                            {STATUS_LABELS[txn.status] ?? txn.status}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right text-sm font-black">{formatCurrencyPKR(txn.amount)}</td>
                        <td className="px-5 py-4 text-right text-xs text-muted-foreground">
                          {new Date(txn.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                    {transactions.length === 0 && (
                      <tr><td colSpan={6} className="px-5 py-12 text-center text-sm text-muted-foreground">No transactions found</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'payouts' && (
        <div className="space-y-4">
          {poLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : poError ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <TriangleAlert className="h-8 w-8 text-destructive" />
              <p className="text-sm font-medium text-destructive">Failed to load payouts</p>
              <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
                <RotateCcw className="h-3.5 w-3.5 mr-1" /> Retry
              </Button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[800px]">
                  <thead>
                    <tr className="border-b border-border bg-muted/30 text-left text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                      <th className="px-5 py-4">Payout</th>
                      <th className="px-5 py-4">Bank Account</th>
                      <th className="px-5 py-4">Status</th>
                      <th className="px-5 py-4 text-right">Amount</th>
                      <th className="px-5 py-4 text-right">Date</th>
                      <th className="px-5 py-4 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {payouts.map((payout) => (
                      <tr key={payout.id} className="transition-colors hover:bg-accent/50">
                        <td className="px-5 py-4">
                          <p className="text-sm font-bold text-foreground">{payout.id.slice(0, 8)}...</p>
                          <p className="text-[10px] text-muted-foreground">{payout.processorRef ?? '-'}</p>
                        </td>
                        <td className="px-5 py-4">
                          <p className="text-sm font-medium">{payout.bankAccountName}</p>
                          <p className="text-[10px] text-muted-foreground">{payout.bankName}</p>
                        </td>
                        <td className="px-5 py-4">
                          <span className={`rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase tracking-tight ${STATUS_STYLES[payout.status] ?? 'bg-muted text-muted-foreground border-border'}`}>
                            {STATUS_LABELS[payout.status] ?? payout.status}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right text-sm font-black">{formatCurrencyPKR(payout.amount)}</td>
                        <td className="px-5 py-4 text-right text-xs text-muted-foreground">
                          {new Date(payout.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-5 py-4 text-center">
                          {payout.status === 'pending' && (
                            <Button size="sm" variant="outline" className="h-8 rounded-lg text-xs font-bold" onClick={() => setConfirmPayoutId(payout.id)}>
                              <Check className="h-3 w-3 mr-1" /> Process
                            </Button>
                          )}
                          {payout.status === 'completed' && <Check className="h-4 w-4 text-emerald-500 mx-auto" />}
                          {payout.status === 'failed' && <X className="h-4 w-4 text-destructive mx-auto" />}
                          {payout.status === 'processing' && <Clock3 className="h-4 w-4 text-amber-500 mx-auto" />}
                        </td>
                      </tr>
                    ))}
                    {payouts.length === 0 && (
                      <tr><td colSpan={6} className="px-5 py-12 text-center text-sm text-muted-foreground">No payout requests found</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Payout confirmation dialog */}
      <AlertDialog open={!!confirmPayoutId} onOpenChange={(open) => !open && setConfirmPayoutId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Payout</AlertDialogTitle>
            <AlertDialogDescription>
              This will process the payout and release funds to the shop owner. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => confirmPayoutId && handleProcessPayout(confirmPayoutId)}>
              Confirm Payout
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
