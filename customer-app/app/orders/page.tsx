'use client';

import Link from 'next/link';
import { useOrders } from '@/features/orders/hooks/useOrders';
import { ClipboardList, ChevronRight, Package, AlertCircle, RefreshCw } from 'lucide-react';
import { cn, formatCurrency } from '@/lib/utils';
import { ORDER_STATUS_LABELS } from '@/features/orders/types';
import type { OrderStatus } from '@/features/orders/types';
import EmptyState from '@/src/components/EmptyState';

import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import CustomerFooter from '@/src/layouts/CustomerFooter';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';
import RequireAuth from '@/src/components/RequireAuth';

const PAYMENT_TYPE_LABELS: Record<string, string> = {
  cash: 'COD',
  jazzcash: 'JazzCash',
  easypaisa: 'EasyPaisa',
};

const STATUS_STYLES: Record<OrderStatus, { bg: string; dot: string }> = {
  new:        { bg: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900', dot: 'bg-blue-500' },
  accepted:   { bg: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900', dot: 'bg-sky-500' },
  preparing:  { bg: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900', dot: 'bg-amber-500' },
  ready:      { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900', dot: 'bg-emerald-500' },
  dispatched: { bg: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-900', dot: 'bg-violet-500' },
  delivered:  { bg: 'bg-green-50 text-green-700 border-green-200 dark:bg-green-950/40 dark:text-green-300 dark:border-green-900', dot: 'bg-green-500' },
  cancelled:  { bg: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900', dot: 'bg-red-500' },
};

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return d.toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatTime(dateStr: string) {
  return new Date(dateStr).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' });
}

function StatusBadge({ status }: { status: OrderStatus }) {
  const style = STATUS_STYLES[status];
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold', style.bg)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', style.dot)} />
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}

export default function OrdersPage() {
  const { data, isLoading, isError, refetch, isFetching } = useOrders();

  const orders = data?.orders ?? [];
  const activeOrders = orders.filter((o) => !['delivered', 'cancelled'].includes(o.status));
  const pastOrders = orders.filter((o) => ['delivered', 'cancelled'].includes(o.status));

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <CustomerNavbar />
      <RequireAuth
        gateIcon={ClipboardList}
        gateHeading="Sign in to view your orders"
        gateBody="Track your orders and reorder your favourites."
      >
        <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-32 pt-5 sm:px-6">
          {/* Header */}
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-foreground">My Orders</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {orders.length > 0
                ? `${orders.length} order${orders.length !== 1 ? 's' : ''} total`
                : 'Track and manage your orders'}
            </p>
          </div>

          {isLoading ? (
            <div className="space-y-3" role="status" aria-label="Loading orders">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse rounded-2xl border border-border bg-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 space-y-3">
                      <div className="flex items-center gap-2">
                        <div className="h-4 w-32 rounded bg-muted" />
                        <div className="h-5 w-16 rounded-full bg-muted" />
                      </div>
                      <div className="h-3 w-40 rounded bg-muted/60" />
                      <div className="h-3 w-56 rounded bg-muted/60" />
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <div className="h-4 w-16 rounded bg-muted" />
                      <div className="h-4 w-4 rounded bg-muted/60" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : isError ? (
            <div role="alert" className="mt-8 flex flex-col items-center gap-4 rounded-2xl border border-border bg-card p-8 text-center">
              <AlertCircle className="h-10 w-10 text-destructive" />
              <div>
                <p className="text-base font-bold text-foreground">Couldn&apos;t load your orders</p>
                <p className="mt-1 text-sm text-muted-foreground">Check your connection and try again.</p>
              </div>
              <button
                type="button"
                onClick={() => refetch()}
                disabled={isFetching}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
              >
                <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} /> Retry
              </button>
            </div>
          ) : orders.length === 0 ? (
            <EmptyState
              icon={<Package size={48} />}
              title="No orders yet"
              description="Your order history will appear here once you place your first order."
              action={
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:bg-primary/90"
                >
                  Browse Shops
                </Link>
              }
            />
          ) : (
            <div className="space-y-8">
              {/* Active Orders */}
              {activeOrders.length > 0 && (
                <section>
                  <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
                    Active Orders ({activeOrders.length})
                  </h2>
                  <div className="space-y-3">
                    {activeOrders.map((order) => (
                      <OrderCard key={order.id} order={order} />
                    ))}
                  </div>
                </section>
              )}

              {/* Past Orders */}
              {pastOrders.length > 0 && (
                <section>
                  <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
                    Past Orders ({pastOrders.length})
                  </h2>
                  <div className="space-y-3">
                    {pastOrders.map((order) => (
                      <OrderCard key={order.id} order={order} />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </main>
      </RequireAuth>
      <CustomerFooter />
      <MobileBottomNav />
    </div>
  );
}

function OrderCard({ order }: {
  order: {
    id: string;
    status: OrderStatus;
    totalAmount: string;
    createdAt: string;
    paymentType?: string | null;
    paymentTransactions?: { status: string; provider: string }[];
    items: { name: string }[];
    shop?: { profile?: { shopName?: string | null } | null } | null;
  }
}) {
  const latestTxn = order?.paymentTransactions?.[0];
  const isGatewayPayment = order.paymentType === 'jazzcash' || order.paymentType === 'easypaisa';
  const isPaid = isGatewayPayment && (latestTxn?.status === 'succeeded' || latestTxn?.status === 'completed' || latestTxn?.status === 'confirmed');

  return (
    <Link
      href={`/orders/${order.id}`}
      className="group block rounded-2xl border border-border bg-card p-4 shadow-sm transition hover:border-primary/40 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-[15px] font-bold text-foreground">
              {order.shop?.profile?.shopName ?? 'Shop'}
            </p>
            <StatusBadge status={order.status} />
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {formatDate(order.createdAt)} at {formatTime(order.createdAt)}
          </p>
          <p className="mt-1 truncate text-sm text-muted-foreground/80">
            {order.items.map((i) => i.name).join(', ')}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-semibold text-muted-foreground">
              {PAYMENT_TYPE_LABELS[order.paymentType ?? ''] ?? order.paymentType}
            </span>
            {isGatewayPayment && (
              <span className={cn(
                'rounded-full px-1.5 py-0.5 text-[8px] font-bold uppercase',
                isPaid ? 'bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
              )}>
                {isPaid ? 'Paid' : 'Pending'}
              </span>
            )}
          </div>
          <p className="text-sm font-bold text-primary">
            {formatCurrency(order.totalAmount)}
          </p>
          <ChevronRight className="h-4 w-4 text-muted-foreground/50 transition group-hover:translate-x-0.5 group-hover:text-primary" />
        </div>
      </div>
    </Link>
  );
}
