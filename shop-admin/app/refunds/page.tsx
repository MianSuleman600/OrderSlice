'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PageHeader from '@/components/admin/PageHeader';
import { adminApi, apiPatch, extractApiError } from '@/lib/api';

type Outcome = 'processing' | 'succeeded' | 'failed';
type Refund = {
  id: string;
  status: 'requested' | Outcome;
  amount: string | number;
  currency: string;
  reason: string;
  gatewayRefId: string | null;
  notes: string | null;
  shop: { profile: { shopName: string } | null };
};

const PAGE_SIZE = 25;

export default function RefundsPage() {
  const client = useQueryClient();
  const [status, setStatus] = useState('');
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<Refund | null>(null);
  const [outcome, setOutcome] = useState<Outcome>('processing');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const refunds = useQuery({
    queryKey: ['admin-refunds', status, offset],
    queryFn: async () => {
      const response = await adminApi.get<{ data: Refund[]; meta: { total: number } }>('/payments/refunds', {
        params: { limit: PAGE_SIZE, offset, ...(status && { status }) },
      });
      return response.data;
    },
  });
  const recordOutcome = useMutation({
    mutationFn: ({ id, status, gatewayRefId, notes }: { id: string; status: Outcome; gatewayRefId: string; notes: string }) =>
      apiPatch(`/payments/refunds/${id}/status`, { status, ...(gatewayRefId && { gatewayRefId }), notes }),
    onSuccess: () => {
      setSelected(null);
      toast.success('Refund outcome recorded');
    },
    onError: error => toast.error(extractApiError(error)),
    onSettled: () => client.invalidateQueries({ queryKey: ['admin-refunds'] }),
  });

  return (
    <section className="space-y-5">
      <PageHeader title="Refunds" description="Track requests and record outcomes from the payment provider." />
      <label className="flex items-center gap-3 text-sm">
        Status
        <select className="rounded-md border bg-background px-3 py-2" value={status} onChange={event => { setStatus(event.target.value); setOffset(0); }}>
          <option value="">All statuses</option>
          <option value="requested">Requested</option>
          <option value="processing">Processing</option>
          <option value="succeeded">Succeeded</option>
          <option value="failed">Failed</option>
        </select>
      </label>
      {refunds.isPending && <p role="status">Loading refunds…</p>}
      {refunds.isError && <p role="alert">{extractApiError(refunds.error)} <Button variant="link" onClick={() => void refunds.refetch()}>Try again</Button></p>}
      {refunds.data?.data.length === 0 && <p className="text-sm text-muted-foreground">No refunds match this filter.</p>}
      {!!refunds.data?.data.length && <ul className="divide-y rounded-xl border bg-card px-4">
        {refunds.data.data.map(refund => (
          <li key={refund.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="min-w-0 break-words">
              <p className="font-semibold">{refund.shop.profile?.shopName ?? 'Unnamed shop'}</p>
              <p className="text-sm text-muted-foreground">{refund.reason}</p>
              <p className="text-sm text-muted-foreground">{refund.currency} {Number(refund.amount).toLocaleString()} · <span className="capitalize">{refund.status}</span></p>
              {refund.gatewayRefId && <p className="text-sm text-muted-foreground">Reference {refund.gatewayRefId}</p>}
            </div>
            {(refund.status === 'requested' || refund.status === 'processing') && <Button variant="outline" onClick={() => {
              setSelected(refund);
              setOutcome(refund.status === 'processing' ? 'succeeded' : 'processing');
              setReference(refund.gatewayRefId ?? '');
              setNotes(refund.notes ?? '');
            }}>Record outcome</Button>}
          </li>
        ))}
      </ul>}
      {refunds.data && (offset > 0 || refunds.data.meta.total > PAGE_SIZE) && <nav aria-label="Refund pagination" className="flex justify-end gap-2">
        <Button variant="outline" disabled={offset === 0} onClick={() => setOffset(offset - PAGE_SIZE)}>Previous</Button>
        <Button variant="outline" disabled={offset + PAGE_SIZE >= refunds.data.meta.total} onClick={() => setOffset(offset + PAGE_SIZE)}>Next</Button>
      </nav>}
      <Dialog open={Boolean(selected)} onOpenChange={open => { if (!open && !recordOutcome.isPending) setSelected(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record refund outcome</DialogTitle>
            <DialogDescription>Use the status shown in the provider portal. Saving records the outcome in OrderSlice.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="refund-outcome">Outcome</Label>
            <select id="refund-outcome" className="w-full rounded-md border bg-background px-3 py-2" value={outcome} onChange={event => setOutcome(event.target.value as Outcome)}>
              {selected?.status !== 'processing' && <option value="processing">Processing</option>}
              <option value="succeeded">Succeeded</option>
              <option value="failed">Failed</option>
            </select>
            <Label htmlFor="refund-reference">Provider reference</Label>
            <Input id="refund-reference" maxLength={200} value={reference} onChange={event => setReference(event.target.value)} />
            <Label htmlFor="refund-note">Note</Label>
            <Input id="refund-note" maxLength={1000} value={notes} onChange={event => setNotes(event.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={recordOutcome.isPending} onClick={() => setSelected(null)}>Cancel</Button>
            <Button disabled={!selected || recordOutcome.isPending} onClick={() => {
              if (selected) recordOutcome.mutate({ id: selected.id, status: outcome, gatewayRefId: reference.trim(), notes: notes.trim() });
            }}>Save outcome</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
