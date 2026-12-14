'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import apiClient from '@/lib/apiClient';
import { useShop } from '@/src/features/auth/hooks/useShop';

type Billing = {
  status: 'trial' | 'active' | 'awaiting_payment' | 'stopped';
  trialEndsAt: string | null;
  stopAt: string | null;
  cycle: { startsAt: string; endsAt: string; feePaisa: number } | null;
  amountToStartPaisa: number;
  balancePaisa: number;
  cycleOrders: number;
  cycleOrderFeesPaisa: number;
  monthlyFeePaisa: number;
  orderFeePaisa: number;
  renewalMonthlyFeePaisa: number;
};

type StatementEntry = {
  reference: string;
  type: 'monthly_charge' | 'order_charge' | 'payment' | 'payment_correction';
  at: string;
  amountPaisa: number;
  creditPaisa: number;
  correctionId: string | null;
  previousAmountPaisa: number | null;
  correctedAmountPaisa: number | null;
};
const entryLabels: Record<StatementEntry['type'], string> = {
  monthly_charge: 'Monthly charge', order_charge: 'Order fee', payment: 'Payment', payment_correction: 'Payment correction',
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

export function HybridBillingPage() {
  const { shop, isLoading } = useShop();
  const query = useQuery({
    queryKey: ['owner', 'hybrid-billing', shop?.id],
    enabled: Boolean(shop?.id),
    refetchInterval: 30_000,
    queryFn: async () => {
      const response = await apiClient.get<{ data: Billing | null }>('/owner/billing');
      return response.data.data;
    },
  });
  const billing = query.data;
  const statement = useQuery({
    queryKey: ['owner', 'hybrid-statement', shop?.id],
    enabled: Boolean(billing),
    refetchInterval: 30_000,
    queryFn: async () => (await apiClient.get<{ data: StatementEntry[] }>('/owner/billing/statement')).data.data,
  });
  const download = useMutation({
    mutationFn: async (reference?: string) => {
      const path = reference ? '/owner/billing/receipt' : '/owner/billing/statement/download';
      const { data } = await apiClient.get<Blob>(path, {
        responseType: 'blob', params: reference ? { reference } : undefined,
      });
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = reference ? 'orderslice-payment-receipt.csv' : 'hybrid-billing-statement.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  });

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Billing</h1>
      {(isLoading || (shop?.id && query.isPending)) && <p role="status">Loading billing…</p>}
      {!isLoading && !shop?.id && <p className="text-muted-foreground">Sign in to a shop account to view billing.</p>}
      {query.isError && (
        <div className="space-y-2">
          <p role="alert" className="text-destructive">We couldn’t load your billing details.</p>
          <Button variant="outline" onClick={() => void query.refetch()}>Try again</Button>
        </div>
      )}
      {billing === null && <p className="text-muted-foreground">Your shop is not on the Monthly Hybrid plan. Contact OrderSlice to discuss your plan.</p>}
      {billing && (
        <Card>
          <CardHeader>
            <CardTitle>Monthly Hybrid</CardTitle>
            <p className="text-sm font-medium">{LABELS[billing.status]}</p>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2 text-sm">
              <p>{money(billing.monthlyFeePaisa)} per month, paid in advance, plus {money(billing.orderFeePaisa)} per completed online order.</p>
              <p className="text-muted-foreground">Cancelled and fully refunded orders have no order fee. Phone and POS orders are outside this plan.</p>
              {billing.status === 'trial' && billing.trialEndsAt && (
                <p>Your trial ends {date(billing.trialEndsAt)} (PKT). Both the monthly fee and order fees are waived during the trial.</p>
              )}
              {billing.status === 'active' && billing.cycle && <p>{money(billing.cycle.feePaisa)} was charged for your current paid period. It ends {date(billing.cycle.endsAt)} (PKT).</p>}
              {(billing.status === 'active' || billing.status === 'trial') &&
                billing.renewalMonthlyFeePaisa !== billing.monthlyFeePaisa && (
                  <p>Your scheduled monthly base fee at renewal is {money(billing.renewalMonthlyFeePaisa)}.</p>
                )}
              {billing.status === 'awaiting_payment' && billing.amountToStartPaisa > 0 && (
                <p>Online ordering is paused. Contact OrderSlice to pay {money(billing.amountToStartPaisa)} and start the next month.</p>
              )}
              {billing.status === 'awaiting_payment' && billing.amountToStartPaisa === 0 && (
                <p>Your credit covers the next month. The billing period starts when your next online order is placed.</p>
              )}
              {billing.stopAt && <p>{billing.status === 'stopped' ? 'Online ordering is paused.' : `Online ordering stops ${date(billing.stopAt)} (PKT).`} Contact OrderSlice to resume renewal.</p>}
            </div>
            <dl className="grid gap-4 rounded-md border p-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-muted-foreground">{billing.balancePaisa > 0 ? 'Available credit' : 'Outstanding balance'}</dt>
                <dd className="text-lg font-semibold">{money(Math.abs(billing.balancePaisa))}</dd>
              </div>
              {billing.cycle && (
                <div>
                  <dt className="text-sm text-muted-foreground">{billing.status === 'active' ? 'Current' : 'Last'} paid period order fees</dt>
                  <dd className="text-lg font-semibold">{money(billing.cycleOrderFeesPaisa)}</dd>
                  <dd className="text-sm text-muted-foreground">{billing.cycleOrders} billable {billing.cycleOrders === 1 ? 'order' : 'orders'}</dd>
                </div>
              )}
            </dl>
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-medium">Recent statement entries</h2>
                <Button size="sm" variant="outline" disabled={download.isPending} onClick={() => download.mutate(undefined)}>Download statement CSV</Button>
              </div>
              <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
                event.preventDefault();
                const reference = String(new FormData(event.currentTarget).get('reference') ?? '').trim();
                if (reference) download.mutate(reference);
              }}>
                <label className="grid gap-1 text-sm">Payment reference
                  <input name="reference" required maxLength={100} pattern=".*\S.*" className="rounded-md border bg-background px-3 py-2" />
                </label>
                <Button size="sm" variant="outline" disabled={download.isPending}>Download receipt CSV</Button>
              </form>
              {download.isError && <p role="alert" className="text-sm text-destructive">{download.variables ? 'Could not download receipt. Check the payment reference and try again.' : 'Could not download the statement. Please try again.'}</p>}
              {statement.isPending && <p role="status" className="text-sm">Loading statement…</p>}
              {statement.isError && <p role="alert" className="text-sm text-destructive">Could not load statement entries.</p>}
              {statement.data?.length === 0 && <p className="text-sm text-muted-foreground">No statement entries yet.</p>}
              {Boolean(statement.data?.length) && <ul className="max-h-64 divide-y overflow-auto rounded-md border">
                {statement.data?.map(entry => (
                  <li key={entry.correctionId ?? `${entry.type}:${entry.reference}`} className="flex flex-wrap justify-between gap-2 p-3 text-sm">
                    <span>{entryLabels[entry.type]} · {date(entry.at)} (PKT)</span>
                    <span>{money(entry.amountPaisa)}{entry.creditPaisa > 0 && ` · ${money(entry.creditPaisa)} refund credit`}</span>
                    {entry.type !== 'monthly_charge' && <span className="w-full break-all text-xs text-muted-foreground">{entry.reference}</span>}
                    {(entry.type === 'payment' || entry.type === 'payment_correction') && (
                      <Button size="sm" variant="outline" disabled={download.isPending}
                        aria-label={`Download receipt for ${entry.reference}`} onClick={() => download.mutate(entry.reference)}>
                        Download receipt
                      </Button>
                    )}
                    {entry.previousAmountPaisa != null && entry.correctedAmountPaisa != null && (
                      <p className="w-full text-xs text-muted-foreground">{money(entry.previousAmountPaisa)} → {money(entry.correctedAmountPaisa)}</p>
                    )}
                  </li>
                ))}
              </ul>}
            </section>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
