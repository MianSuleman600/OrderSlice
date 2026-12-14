'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { CheckCircle2, Circle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { apiGet, apiPut, extractApiError } from '@/lib/api';

type Readiness = {
  invite: 'direct' | 'accepted' | 'pending';
  subscriptionActive: boolean;
  publishedItems: number;
  deliveryReady: boolean;
  shopActive: boolean;
  acceptingOrders: boolean;
  testOrder: { orderId: string; verifiedAt: string } | null;
  testOrders: { id: string; orderType: string; createdAt: string }[];
};

export default function OnboardingChecklist({ shopId }: { shopId: string }) {
  const path = `/shops/${encodeURIComponent(shopId)}/onboarding`;
  const queryKey = ['shop-onboarding', shopId] as const;
  const queryClient = useQueryClient();
  const [orderId, setOrderId] = useState('');
  const query = useQuery({ queryKey, queryFn: () => apiGet<Readiness>(path) });
  const verify = useMutation({
    mutationFn: (selectedId: string) => apiPut(`${path}/test-order`, { orderId: selectedId }),
    onSuccess: () => {
      setOrderId('');
      toast.success('Test order verified');
      return queryClient.invalidateQueries({ queryKey });
    },
    onError: error => toast.error(extractApiError(error)),
  });
  const data = query.data;
  const checks = data ? [
    { label: data.invite === 'direct' ? 'Shop provisioned directly' : 'Invitation accepted', done: data.invite !== 'pending' },
    { label: 'Subscription active', done: data.subscriptionActive },
    { label: 'Published menu', detail: `${data.publishedItems} orderable ${data.publishedItems === 1 ? 'item' : 'items'}`, done: data.publishedItems > 0 },
    { label: 'Delivery location and radius configured', done: data.deliveryReady },
    { label: 'Shop active and accepting orders', done: data.shopActive && data.acceptingOrders },
    { label: 'Test order verified', done: Boolean(data.testOrder) },
  ] : [];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle>Onboarding checklist</CardTitle>
        <Button variant="outline" size="sm" disabled={query.isFetching} onClick={() => void query.refetch()}>Refresh</Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {query.isPending && <p role="status">Checking shop readiness…</p>}
        {query.isError && <p role="alert" className="text-sm text-destructive">{extractApiError(query.error)}</p>}
        {data && <>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Launch checks">
            {checks.map(check => (
              <li key={check.label} className="flex items-start gap-2 rounded-lg border p-3 text-sm">
                {check.done ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden /> : <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />}
                <div><span className="sr-only">{check.done ? 'Complete' : 'Pending'}. </span><p className="font-medium">{check.label}</p>
                  {check.detail && <p className="text-muted-foreground">{check.detail}</p>}
                </div>
              </li>
            ))}
          </ul>
          {data.testOrder && <p className="text-sm text-muted-foreground">
            Verified <Link className="font-medium text-primary underline" href={`/orders/${data.testOrder.orderId}`}>order #{data.testOrder.orderId.slice(-8)}</Link> on {new Date(data.testOrder.verifiedAt).toLocaleString()}.
          </p>}
          {!data.testOrder && !data.testOrders.length && <p className="text-sm text-muted-foreground">Place an order through customer checkout and mark it delivered. Confirm any online payment. POS, phone and refunded orders do not qualify.</p>}
          {data.testOrders.length > 0 && <form className="flex flex-wrap items-end gap-3" onSubmit={event => {
            event.preventDefault();
            if (orderId) verify.mutate(orderId);
          }}>
            <label className="grid gap-1 text-sm">Completed test order
              <select className="h-9 max-w-full rounded-md border bg-background px-2" value={orderId} onChange={event => setOrderId(event.target.value)}>
                <option value="">Select an order</option>
                {data.testOrders.map(order => <option key={order.id} value={order.id}>#{order.id.slice(-8)} · {order.orderType} · {new Date(order.createdAt).toLocaleDateString()}</option>)}
              </select>
            </label>
            {orderId && <Button asChild variant="outline"><Link href={`/orders/${orderId}`}>Review order</Link></Button>}
            <Button type="submit" disabled={!orderId || verify.isPending || orderId === data.testOrder?.orderId}>{verify.isPending ? 'Verifying…' : 'Mark verified'}</Button>
          </form>}
        </>}
      </CardContent>
    </Card>
  );
}
