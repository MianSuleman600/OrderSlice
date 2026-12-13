'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import PageHeader from '@/components/admin/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { apiGet, apiPatch, extractApiError } from '@/lib/api';
import { formatCurrencyPKR } from '@/lib/formatters';

type CaseStatus = 'open' | 'in_progress' | 'resolved';
type OrderCase = { status: CaseStatus; assignedTo: string | null; followUpAt: string | null; updatedAt: string };
type Order = {
  id: string; shopId: string; shopName: string; status: string; orderType: string;
  paymentType: string | null; paymentStatus: string; totalAmount: string; deliveryFee: string;
  createdAt: string; rejectionReason: string | null; adminCase: OrderCase | null;
  items: { id: string; name: string; sizeName: string | null; quantity: number; subtotal: string }[];
  statusEvents: { id: string; status: string; createdAt: string }[];
  paymentTransactions: { id: string; provider: string; status: string; amount: string; createdAt: string; processedAt: string | null }[];
  refunds: { id: string; status: string; amount: string; createdAt: string; processedAt: string | null }[];
  staff: { id: string; name: string }[];
};
type CaseEvent = {
  id: string; actorName: string; note: string | null; createdAt: string;
  changes: { status?: CaseStatus; assignee?: string | null; followUpAt?: string | null } | null;
};

const statusLabel = (status: string) => status.replaceAll('_', ' ');
const displayDate = (value: string) => new Date(value).toLocaleString();

function localDateTime(value: string | null | undefined) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function CaseHistory({ order }: { order: Order }) {
  const queryClient = useQueryClient();
  const base = `/orders/${order.id}`;
  const [status, setStatus] = useState(order.adminCase?.status ?? 'open');
  const [assignee, setAssignee] = useState(order.adminCase?.assignedTo ?? '');
  const [followUp, setFollowUp] = useState(localDateTime(order.adminCase?.followUpAt));
  const [note, setNote] = useState('');
  const historyKey = ['order-case-history', order.id] as const;
  const history = useInfiniteQuery({
    queryKey: historyKey,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => apiGet<{ events: CaseEvent[]; next: string | null }>(`${base}/case-events`, pageParam ? { before: pageParam } : undefined),
    getNextPageParam: page => page.next ?? undefined,
  });
  const save = useMutation({
    mutationFn: () => apiPatch(`${base}/case`, {
      status,
      ...(assignee !== (order.adminCase?.assignedTo ?? '') && { assignedTo: assignee || null }),
      ...(followUp !== localDateTime(order.adminCase?.followUpAt) && { followUpAt: followUp ? new Date(followUp).toISOString() : null }),
      ...(note.trim() && { note: note.trim() }),
      expectedUpdatedAt: order.adminCase?.updatedAt ?? null,
    }),
    onSuccess: async () => {
      setNote('');
      toast.success('Case saved');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-order', order.id] }),
        queryClient.invalidateQueries({ queryKey: historyKey }),
      ]);
    },
    onError: error => toast.error(extractApiError(error)),
  });
  const events = history.data?.pages.flatMap(page => page.events) ?? [];
  const assignedEligible = order.staff.some(user => user.id === assignee);

  return (
    <Card>
      <CardHeader><CardTitle>Support case</CardTitle></CardHeader>
      <CardContent className="space-y-6">
        <form className="space-y-4" onSubmit={event => { event.preventDefault(); save.mutate(); }}>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="grid gap-1 text-sm">Status
              <select className="h-9 rounded-md border bg-background px-2" value={status} onChange={event => setStatus(event.target.value as CaseStatus)}>
                <option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm">Assigned to
              <select className="h-9 rounded-md border bg-background px-2" value={assignee} onChange={event => setAssignee(event.target.value)}>
                <option value="">Unassigned</option>
                {assignee && !assignedEligible && <option value={assignee}>Unavailable admin</option>}
                {order.staff.map(user => <option key={user.id} value={user.id}>{user.name}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm">Follow-up <Input type="datetime-local" value={followUp} onChange={event => setFollowUp(event.target.value)} /></label>
          </div>
          <label className="grid gap-1 text-sm">Internal note
            <textarea className="min-h-24 rounded-md border bg-background p-2" value={note} maxLength={2000} onChange={event => setNote(event.target.value)} />
          </label>
          {save.isError && <p role="alert" className="text-sm text-destructive">{extractApiError(save.error)}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save case'}</Button>
            {save.isError && <Button type="button" variant="outline" onClick={() => void queryClient.invalidateQueries({ queryKey: ['admin-order', order.id] })}>Refresh case</Button>}
          </div>
        </form>
        <section aria-label="Case history" className="space-y-3 border-t pt-4">
          <h2 className="font-semibold">Case history</h2>
          {history.isPending && <p role="status">Loading case history…</p>}
          {history.isError && <p role="alert">Could not load case history. <button type="button" className="underline" onClick={() => void history.refetch()}>Try again</button></p>}
          {history.isSuccess && !events.length && <p className="text-sm text-muted-foreground">No case activity yet.</p>}
          <ul className="divide-y">
            {events.map(event => <li key={event.id} className="space-y-1 py-3 text-sm">
              <p className="font-medium">{event.actorName} <time className="ml-2 font-normal text-muted-foreground" dateTime={event.createdAt}>{displayDate(event.createdAt)}</time></p>
              {event.changes?.status && <p className="capitalize">Status changed to {statusLabel(event.changes.status)}</p>}
              {event.changes?.assignee !== undefined && <p>{event.changes.assignee ? `Assigned to ${event.changes.assignee}` : 'Assignment cleared'}</p>}
              {event.changes?.followUpAt !== undefined && <p>{event.changes.followUpAt ? `Follow-up set for ${displayDate(event.changes.followUpAt)}` : 'Follow-up cleared'}</p>}
              {event.note && <p className="whitespace-pre-wrap break-words">{event.note}</p>}
            </li>)}
          </ul>
          {history.hasNextPage && <Button size="sm" variant="outline" disabled={history.isFetchingNextPage} onClick={() => void history.fetchNextPage()}>Load earlier activity</Button>}
        </section>
      </CardContent>
    </Card>
  );
}

export default function AdminOrderDetailsPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const query = useQuery({ queryKey: ['admin-order', orderId], queryFn: () => apiGet<Order>(`/orders/${encodeURIComponent(orderId)}`) });
  if (query.isPending) return <p role="status">Loading order…</p>;
  if (query.isError) return <div className="space-y-3"><p role="alert">{extractApiError(query.error)}</p><Button variant="outline" onClick={() => void query.refetch()}>Try again</Button> <Link className="underline" href="/orders">Back to orders</Link></div>;

  const order = query.data;
  const timeline = [
    { id: 'created', date: order.createdAt, label: 'Order placed' },
    ...order.statusEvents.map(event => ({ id: `status-${event.id}`, date: event.createdAt, label: `Order ${statusLabel(event.status)}` })),
    ...order.paymentTransactions.flatMap(payment => [
      { id: `payment-${payment.id}`, date: payment.createdAt, label: `${payment.provider} payment initiated` },
      ...(payment.processedAt ? [{ id: `processed-${payment.id}`, date: payment.processedAt, label: `Payment ${statusLabel(payment.status)}` }] : []),
    ]),
    ...order.refunds.flatMap(refund => [
      { id: `refund-${refund.id}`, date: refund.createdAt, label: `Refund requested · ${formatCurrencyPKR(Number(refund.amount))}` },
      ...(refund.processedAt ? [{ id: `refund-result-${refund.id}`, date: refund.processedAt, label: `Refund ${statusLabel(refund.status)}` }] : []),
    ]),
  ].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

  return (
    <div className="space-y-5">
      <Button asChild variant="outline" size="sm"><Link href="/orders">Back to orders</Link></Button>
      <PageHeader title={`Order #${order.id.slice(-8).toUpperCase()}`} description={order.shopName} />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Order summary</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="capitalize">{statusLabel(order.status)} · {statusLabel(order.orderType)}</p>
            <p className="capitalize">{order.paymentType ?? 'Payment method unrecorded'} · {statusLabel(order.paymentStatus)}</p>
            {order.rejectionReason && <p className="break-words">Rejection reason · {order.rejectionReason}</p>}
            <ul className="divide-y border-y">
              {order.items.map(item => <li key={item.id} className="flex justify-between gap-3 py-2"><span>{item.quantity} × {item.name}{item.sizeName ? ` · ${item.sizeName}` : ''}</span><span>{formatCurrencyPKR(Number(item.subtotal))}</span></li>)}
            </ul>
            {Number(order.deliveryFee) > 0 && <p>Delivery fee · {formatCurrencyPKR(Number(order.deliveryFee))}</p>}
            <p className="font-semibold">Total · {formatCurrencyPKR(Number(order.totalAmount))}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Timeline</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {!order.statusEvents.length && <p className="text-muted-foreground">Status changes before tracking was enabled are unavailable.</p>}
            <ol className="space-y-3 border-l pl-4">
              {timeline.map(event => <li key={event.id}><p>{event.label}</p><time className="text-xs text-muted-foreground" dateTime={event.date}>{displayDate(event.date)}</time></li>)}
            </ol>
          </CardContent>
        </Card>
      </div>
      <CaseHistory key={order.adminCase?.updatedAt ?? order.id} order={order} />
    </div>
  );
}
