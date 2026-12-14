'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { adminApi, apiGet, apiPost, extractApiError } from '@/lib/api';

type Policy = { effectiveAt: string; monthlyFeePaisa: number; orderFeePaisa: number; trialMonths: number };
type Schedule = { current: Policy; scheduled: Policy | null };
const key = ['hybrid-pricing'] as const;
const pkr = new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const pkDate = new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi' });

function summarize(policy: Policy) {
  return `${pkr.format(policy.monthlyFeePaisa / 100)} per month · ${pkr.format(policy.orderFeePaisa / 100)} per order · ${policy.trialMonths ? `${policy.trialMonths} month free trial` : 'Trials disabled'}`;
}

export default function HybridPricingSettings() {
  const client = useQueryClient();
  const pricing = useQuery({ queryKey: key, queryFn: () => apiGet<Schedule>('/hybrid-pricing'), refetchInterval: 30_000 });
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: key }),
    client.invalidateQueries({ queryKey: ['plan-definitions'] }),
    client.invalidateQueries({ queryKey: ['hybrid-billing'] }),
    client.invalidateQueries({ queryKey: ['hybrid-renewals'] }),
  ]);
  const publish = useMutation({
    mutationFn: (input: Omit<Policy, 'effectiveAt'> & { effectiveAt?: string }) => apiPost('/hybrid-pricing', input),
    onSuccess: refresh,
  });
  const cancel = useMutation({
    mutationFn: (effectiveAt: string) => adminApi.delete('/hybrid-pricing/scheduled', { params: { effectiveAt } }),
    onSuccess: refresh,
  });
  const schedule = pricing.data;
  const busy = publish.isPending || cancel.isPending;

  return (
    <Card>
      <CardHeader><CardTitle>Hybrid pricing</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {pricing.isPending && <p role="status">Loading current rates…</p>}
        {pricing.isError && <div className="space-y-2"><p role="alert">{extractApiError(pricing.error)}</p>
          <Button variant="outline" onClick={() => void pricing.refetch()}>Retry</Button>
        </div>}
        {schedule && <>
          <p className="text-sm"><strong>Current rates</strong><br />{summarize(schedule.current)}</p>
          {schedule.scheduled ? <>
            <p className="text-sm"><strong>Scheduled for {pkDate.format(new Date(schedule.scheduled.effectiveAt))} (PKT)</strong><br />{summarize(schedule.scheduled)}</p>
            <Button disabled={busy} variant="outline" onClick={() => cancel.mutate(schedule.scheduled!.effectiveAt)}>Cancel scheduled change</Button>
          </> : (
            <form key={schedule.current.effectiveAt} className="space-y-4" onSubmit={event => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const day = data.get('effectiveDate');
              publish.mutate({
                monthlyFeePaisa: Math.round(Number(data.get('monthly')) * 100),
                orderFeePaisa: Math.round(Number(data.get('order')) * 100),
                trialMonths: Number(data.get('trial')),
                ...(day ? { effectiveAt: new Date(`${day}T00:00:00+05:00`).toISOString() } : {}),
              });
            }}>
              <p className="text-sm text-muted-foreground">Rates apply to new orders and renewals after the effective time. Existing paid periods, stored order fees and active trials keep their original terms.</p>
              <fieldset className="grid gap-4 sm:grid-cols-2" disabled={busy}>
                <div className="space-y-1"><Label htmlFor="hybrid-monthly">Monthly fee (PKR)</Label><Input id="hybrid-monthly" name="monthly" type="number" min={0.01} max={1_000_000} step="0.01" required defaultValue={schedule.current.monthlyFeePaisa / 100} /></div>
                <div className="space-y-1"><Label htmlFor="hybrid-order">Completed-order fee (PKR)</Label><Input id="hybrid-order" name="order" type="number" min={0} max={1_000_000} step="0.01" required defaultValue={schedule.current.orderFeePaisa / 100} /></div>
                <div className="space-y-1"><Label htmlFor="hybrid-trial">Trial months (0 disables new trials)</Label><Input id="hybrid-trial" name="trial" type="number" min={0} max={3} required defaultValue={schedule.current.trialMonths} /></div>
                <div className="space-y-1"><Label htmlFor="hybrid-date">Effective date at midnight PKT (optional)</Label><Input id="hybrid-date" name="effectiveDate" type="date" /></div>
              </fieldset>
              <Button disabled={busy} type="submit">Publish rate change</Button>
            </form>
          )}
        </>}
        {(publish.isError || cancel.isError) && <p role="alert" className="text-sm text-destructive">{extractApiError(publish.error ?? cancel.error)}</p>}
      </CardContent>
    </Card>
  );
}
