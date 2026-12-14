'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAdminSession } from '@/hooks/useAdminAuth';
import { apiGet, apiPost, extractApiError } from '@/lib/api';
import { downloadReport } from '@/hooks/useAdminReports';
import type { HybridStatementEntry } from '@/types/api';
import PaymentCorrectionForm from './PaymentCorrectionForm';

type Billing = {
  status: 'trial' | 'active' | 'awaiting_payment' | 'stopped';
  canStartTrial: boolean;
  trialEndsAt: string | null;
  stopAt: string | null;
  cycle: { startsAt: string; endsAt: string } | null;
  balancePaisa: number;
  amountToStartPaisa: number;
  orderFeesPaisa: number;
  billedOrders: number;
  monthlyFeePaisa: number;
  orderFeePaisa: number;
  trialMonths: number;
};

const LABELS: Record<Billing['status'], string> = {
  trial: 'Free trial',
  active: 'Active',
  awaiting_payment: 'Awaiting renewal',
  stopped: 'Stopped',
};

const currency = new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const pakistanDate = new Intl.DateTimeFormat('en-PK', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi',
});
const money = (paisa: number) => currency.format(paisa / 100);
const date = (value: string) => pakistanDate.format(new Date(value));
const entryLabels: Record<HybridStatementEntry['type'], string> = {
  monthly_charge: 'Monthly charge', order_charge: 'Order fee', payment: 'Payment', payment_correction: 'Payment correction',
};

export default function ShopBillingPanel({ shopId }: { shopId: string }) {
  const { data: admin } = useAdminSession();
  const client = useQueryClient();
  const [confirmation, setConfirmation] = useState<'enable' | 'stop' | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [correcting, setCorrecting] = useState(false);
  const [refundOrderId, setRefundOrderId] = useState('');
  const [refundReference, setRefundReference] = useState('');
  const queryKey = ['hybrid-billing', shopId] as const;
  const path = `/hybrid-billing/${encodeURIComponent(shopId)}`;
  const access = admin?.adminAccess ?? 'platform';
  const canEdit = Boolean(admin) && (access === 'platform' || access === 'finance');
  const query = useQuery({
    queryKey,
    queryFn: () => apiGet<Billing | null>(path),
    enabled: Boolean(admin) && access !== 'support',
    refetchInterval: 30_000,
  });
  const pricing = useQuery({
    queryKey: ['hybrid-pricing'],
    queryFn: () => apiGet<{ current: { trialMonths: number } }>('/hybrid-pricing'),
    enabled: canEdit && query.data === null,
  });
  const statementKey = ['hybrid-statement', shopId] as const;
  const statement = useQuery({
    queryKey: statementKey,
    queryFn: () => apiGet<HybridStatementEntry[]>(`${path}/statement`),
    enabled: Boolean(query.data),
    refetchInterval: 30_000,
  });
  const statementDownload = useMutation({ mutationFn: () => downloadReport('hybrid-statement', shopId) });
  const mutation = useMutation({
    mutationFn: ({ suffix, body }: { suffix: string; body?: unknown }) => apiPost(`${path}${suffix}`, body),
    onSuccess: async (_, { suffix }) => {
      if (suffix === '/payments') {
        setPaymentAmount('');
        setPaymentReference('');
      }
      if (suffix === '/cash-refund') {
        setRefundOrderId('');
        setRefundReference('');
      }
      if (suffix === '/payment-corrections') setCorrecting(false);
      setConfirmation(null);
      await Promise.all([
        client.invalidateQueries({ queryKey }),
        client.invalidateQueries({ queryKey: statementKey }),
        client.invalidateQueries({ queryKey: ['admin-finance'] }),
        client.invalidateQueries({ queryKey: ['reconciliation'] }),
        client.invalidateQueries({ queryKey: ['subscriptions'] }),
        client.invalidateQueries({ queryKey: ['hybrid-renewals'] }),
        client.invalidateQueries({ queryKey: ['shop-onboarding', shopId] }),
      ]);
      toast.success('Billing updated');
    },
    onError: error => toast.error(extractApiError(error)),
  });

  function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d+(\.\d{1,2})?$/.test(paymentAmount) || !paymentReference.trim()) {
      toast.error('Enter a receipt reference and a valid amount with up to two decimal places.');
      return;
    }
    const [rupees, paisa = ''] = paymentAmount.split('.');
    const amountPaisa = Number(rupees) * 100 + Number(paisa.padEnd(2, '0'));
    if (!Number.isSafeInteger(amountPaisa) || amountPaisa <= 0 || amountPaisa > 100_000_000) {
      toast.error('Enter a payment amount from PKR 0.01 to PKR 1,000,000.');
      return;
    }
    mutation.mutate({ suffix: '/payments', body: { amountPaisa, reference: paymentReference } });
  }

  function submitRefund(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!refundOrderId.trim() || !refundReference.trim()) return;
    mutation.mutate({
      suffix: '/cash-refund',
      body: { orderId: refundOrderId.trim(), reference: refundReference },
    });
  }

  if (!admin || access === 'support') return null;
  const billing = query.data;
  const busy = mutation.isPending;
  const trialMonths = pricing.data?.current.trialMonths ?? 0;

  return (
    <Card>
      <CardHeader><CardTitle>Shop billing</CardTitle></CardHeader>
      <CardContent className="space-y-5">
        {query.isPending && <p role="status">Loading billing…</p>}
        {query.isError && (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-destructive">{extractApiError(query.error)}</p>
            <Button size="sm" variant="outline" onClick={() => void query.refetch()}>Retry</Button>
          </div>
        )}
        {billing === null && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Monthly Hybrid billing is not enabled for this shop.</p>
            {canEdit && (confirmation === 'enable' ? (
              <>
                <p className="text-sm">Confirm the shop has agreed to switch to Monthly Hybrid. New online orders will follow the new terms.</p>
                <div className="flex flex-wrap gap-2">
                  {trialMonths > 0 &&
                    <Button disabled={busy} onClick={() => mutation.mutate({ suffix: '', body: { freeTrial: true } })}>
                      Enable with {trialMonths}-month trial
                    </Button>}
                  <Button disabled={busy} variant="outline" onClick={() => mutation.mutate({ suffix: '', body: { freeTrial: false } })}>Enable without trial</Button>
                  <Button disabled={busy} variant="ghost" onClick={() => setConfirmation(null)}>Back</Button>
                </div>
              </>
            ) : <Button onClick={() => setConfirmation('enable')}>Set up Monthly Hybrid</Button>)}
          </div>
        )}
        {billing && (
          <>
            <div className="space-y-1 text-sm">
              <p><strong>{LABELS[billing.status]}</strong> · {money(billing.monthlyFeePaisa)} per month + {money(billing.orderFeePaisa)} per completed online order</p>
              {billing.status === 'trial' && billing.trialEndsAt && <p>Trial ends {date(billing.trialEndsAt)} (PKT).</p>}
              {billing.status === 'active' && billing.cycle && <p>Paid period ends {date(billing.cycle.endsAt)} (PKT).</p>}
              {billing.stopAt && billing.status !== 'stopped' && <p>Online ordering stops {date(billing.stopAt)} (PKT).</p>}
            </div>
            <dl className="grid gap-3 rounded-md border p-3 text-sm sm:grid-cols-2">
              <div><dt className="text-muted-foreground">{billing.balancePaisa > 0 ? 'Available credit' : 'Outstanding balance'}</dt><dd className="font-semibold">{money(Math.abs(billing.balancePaisa))}</dd></div>
              <div><dt className="text-muted-foreground">Order fees to date · {billing.billedOrders} orders</dt><dd className="font-semibold">{money(billing.orderFeesPaisa)}</dd></div>
              {billing.status === 'awaiting_payment' && (
                <div><dt className="text-muted-foreground">Payment needed to start the next month</dt><dd className="font-semibold">{money(billing.amountToStartPaisa)}</dd></div>
              )}
            </dl>
            <section className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-medium">Recent statement entries</h3>
                {canEdit && <Button variant="outline" size="sm" disabled={statementDownload.isPending}
                  onClick={() => statementDownload.mutate()}>Download statement CSV</Button>}
              </div>
              {statementDownload.isError && <p role="alert" className="text-sm text-destructive">{extractApiError(statementDownload.error)}</p>}
              {statement.isError && <p role="alert" className="text-sm text-destructive">{extractApiError(statement.error)}</p>}
              {statement.isPending && <p role="status" className="text-sm">Loading statement…</p>}
              {statement.data?.length === 0 && <p className="text-sm text-muted-foreground">No statement entries yet.</p>}
              {Boolean(statement.data?.length) && (
                <div className="max-h-64 overflow-auto rounded-md border">
                  <ul className="divide-y">
                    {statement.data?.map(entry => (
                      <li key={entry.correctionId ?? `${entry.type}:${entry.reference}`} className="flex flex-wrap justify-between gap-2 p-3 text-sm">
                        <span>{entryLabels[entry.type]} <span className="text-muted-foreground">· {date(entry.at)}</span></span>
                        <span>{money(entry.amountPaisa)}{entry.creditPaisa > 0 && ` · ${money(entry.creditPaisa)} refund credit`}</span>
                        {entry.type !== 'monthly_charge' && <span className="w-full break-all text-xs text-muted-foreground">{entry.reference}</span>}
                        {entry.previousAmountPaisa != null && entry.correctedAmountPaisa != null && (
                          <p className="w-full text-xs text-muted-foreground">
                            {money(entry.previousAmountPaisa)} → {money(entry.correctedAmountPaisa)}
                            {entry.reason && <> · {entry.reason}</>}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
            {canEdit && (
              <div className="space-y-4">
                {billing.canStartTrial && <Button disabled={busy} onClick={() => mutation.mutate({ suffix: '/trial' })}>Start {billing.trialMonths}-month free trial</Button>}
                <form onSubmit={submitPayment} className="space-y-2 border-t pt-4">
                  <p className="text-sm font-medium">Record a received billing payment</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1"><Label htmlFor={`payment-amount-${shopId}`}>Amount (PKR)</Label><Input id={`payment-amount-${shopId}`} inputMode="decimal" value={paymentAmount} onChange={event => setPaymentAmount(event.target.value)} required /></div>
                    <div className="space-y-1"><Label htmlFor={`payment-ref-${shopId}`}>Receipt reference</Label><Input id={`payment-ref-${shopId}`} value={paymentReference} onChange={event => setPaymentReference(event.target.value)} maxLength={100} required /></div>
                  </div>
                  <Button type="submit" size="sm" disabled={busy}>Record payment</Button>
                </form>
                {correcting ? (
                  <PaymentCorrectionForm path={`${path}/payment-corrections`} busy={busy}
                    onSave={body => mutation.mutateAsync({ suffix: '/payment-corrections', body })}
                    onClose={() => setCorrecting(false)} />
                ) : <Button variant="outline" size="sm" disabled={busy} onClick={() => setCorrecting(true)}>Correct payment</Button>}
                <form onSubmit={submitRefund} className="space-y-2 border-t pt-4">
                  <p className="text-sm font-medium">Record a verified full cash refund</p>
                  <p className="text-sm text-muted-foreground">Record the refund after the customer has received the full cash amount. This reverses the order fee.</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1"><Label htmlFor={`refund-order-${shopId}`}>Order ID</Label><Input id={`refund-order-${shopId}`} value={refundOrderId} onChange={event => setRefundOrderId(event.target.value)} maxLength={36} required /></div>
                    <div className="space-y-1"><Label htmlFor={`refund-ref-${shopId}`}>Refund reference</Label><Input id={`refund-ref-${shopId}`} value={refundReference} onChange={event => setRefundReference(event.target.value)} maxLength={100} required /></div>
                  </div>
                  <Button type="submit" size="sm" variant="outline" disabled={busy}>Record cash refund</Button>
                </form>
                <div className="space-y-2 border-t pt-4">
                  {billing.stopAt ? (
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => mutation.mutate({ suffix: '/resume' })}>Resume renewal</Button>
                  ) : confirmation === 'stop' ? (
                    <>
                      <p className="text-sm">Online ordering will stop when the current paid period or trial ends. Any outstanding balance will remain due.</p>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="destructive" disabled={busy} onClick={() => mutation.mutate({ suffix: '/stop' })}>Confirm stop</Button>
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirmation(null)}>Back</Button>
                      </div>
                    </>
                  ) : <Button size="sm" variant="outline" disabled={busy} onClick={() => setConfirmation('stop')}>Stop renewal</Button>}
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
