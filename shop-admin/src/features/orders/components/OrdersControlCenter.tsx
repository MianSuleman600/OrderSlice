'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AlertTriangle, PackageCheck, ShoppingBag, TimerReset, Search } from 'lucide-react';
import MetricCard from '@/components/admin/MetricCard';
import PageHeader from '@/components/admin/PageHeader';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useAdminOrders } from '@/hooks/useOrders';
import { formatCurrencyPKR } from '@/lib/formatters';
import type { AdminOrderStatus } from '@/types/api';

const STATUS_OPTIONS: Array<{ value: 'all' | AdminOrderStatus; label: string }> = [
  { value: 'all', label: 'All statuses' },
  { value: 'new', label: 'New' },
  { value: 'preparing', label: 'Preparing' },
  { value: 'out-for-delivery', label: 'Out for Delivery' },
  { value: 'delayed', label: 'Delayed' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const STATUS_STYLES: Record<AdminOrderStatus, string> = {
  new: 'bg-primary/10 text-primary border-primary/20',
  preparing: 'bg-secondary/15 text-secondary-foreground border-border',
  'out-for-delivery': 'bg-accent/10 text-accent border-accent/20',
  delayed: 'bg-destructive/10 text-destructive border-destructive/20',
  completed: 'bg-muted text-foreground border-border',
  cancelled: 'bg-muted text-muted-foreground border-border',
};

export default function OrdersControlCenter() {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get('search') ?? '';
  const [search, setSearch] = useState(initialSearch);
  const [status, setStatus] = useState<'all' | AdminOrderStatus>('all');
  const { data, isLoading, isError } = useAdminOrders({ search, status, limit: 100 });
  const orders = useMemo(() => data?.orders ?? [], [data?.orders]);

  const stats = useMemo(() => {
    const liveOrders = orders.filter((order) => ['new', 'preparing', 'out-for-delivery'].includes(order.status)).length;
    const delayedOrders = orders.filter((order) => order.status === 'delayed').length;
    const completedOrders = orders.filter((order) => order.status === 'completed').length;
    const platformRevenue = orders
      .filter((order) => order.status === 'completed')
      .reduce((sum, order) => sum + order.total, 0);

    return { liveOrders, delayedOrders, completedOrders, platformRevenue };
  }, [orders]);

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Ops Monitor"
        title="Orders Control Center"
        description="Track live orders across all shops, catch delays early, and keep platform operations moving."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Live Orders" value={stats.liveOrders.toString()} helper="Needs active operational tracking" icon={ShoppingBag} />
        <MetricCard label="Delayed" value={stats.delayedOrders.toString()} helper="Orders requiring intervention" icon={AlertTriangle} />
        <MetricCard label="Completed" value={stats.completedOrders.toString()} helper="Closed in the current result set" icon={PackageCheck} />
        <MetricCard label="Completed GMV" value={formatCurrencyPKR(stats.platformRevenue)} helper="Completed order volume in the current result set" icon={TimerReset} />
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_220px_auto]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search order, shop, or customer..."
              className="pl-10"
            />
          </div>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as 'all' | AdminOrderStatus)}
            className="h-9 rounded-md border border-border bg-background px-3 text-sm font-medium outline-none"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <Button variant="outline" onClick={() => { setSearch(''); setStatus('all'); }}>
            Reset
          </Button>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead>
              <tr className="border-b border-border text-left text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                <th className="px-2 py-4">Order</th>
                <th className="px-2 py-4">Shop</th>
                <th className="px-2 py-4">Customer</th>
                <th className="px-2 py-4">City</th>
                <th className="px-2 py-4">Status</th>
                <th className="px-2 py-4 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {isLoading ? (
                [...Array(6)].map((_, index) => (
                  <tr key={index}>
                    <td className="px-2 py-4" colSpan={6}>
                      <div className="h-12 animate-pulse rounded-xl bg-muted/60" />
                    </td>
                  </tr>
                ))
              ) : isError ? (
                <tr>
                  <td className="px-2 py-10 text-center text-sm text-destructive" colSpan={6}>
                    Unable to load live orders right now.
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td className="px-2 py-10 text-center text-sm text-muted-foreground" colSpan={6}>
                    No orders matched your current filters.
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="hover:bg-muted/30">
                    <td className="px-2 py-4">
                      <p className="text-sm font-bold text-foreground">{order.id}</p>
                      <p className="text-xs text-muted-foreground">{new Date(order.placedAt).toLocaleTimeString()}</p>
                    </td>
                    <td className="px-2 py-4 text-sm font-medium text-foreground">{order.shopName}</td>
                    <td className="px-2 py-4 text-sm text-foreground">{order.customer}</td>
                    <td className="px-2 py-4 text-sm text-muted-foreground">{order.city}</td>
                    <td className="px-2 py-4">
                      <span className={`rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase tracking-tight ${STATUS_STYLES[order.status]}`}>
                        {order.status.replaceAll('-', ' ')}
                      </span>
                    </td>
                    <td className="px-2 py-4 text-right text-sm font-bold text-foreground">{formatCurrencyPKR(order.total)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

