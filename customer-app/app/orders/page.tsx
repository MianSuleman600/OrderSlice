'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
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
import { UiIcon } from '@/src/components/icons/UiIcon';

const PAYMENT_TYPE_LABELS: Record<string, string> = {
  cash: 'COD',
  jazzcash: 'JazzCash',
  easypaisa: 'EasyPaisa',
};

const STATUS_STYLES: Record<OrderStatus, { bg: string; dot: string }> = {
  new:        { bg: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900', dot: 'bg-blue-500' },
  accepted:   { bg: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900', dot: 'bg-sky-500' },
  preparing:  { bg: 'bg-[#FFEBE4] text-[#FF7622] border-[#FF7622]/30 dark:bg-[#FF7622]/15 dark:text-[#FF9C5F] dark:border-[#FF7622]/30', dot: 'bg-[#FF7622]' },
  ready:      { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900', dot: 'bg-emerald-500' },
  dispatched: { bg: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-900', dot: 'bg-violet-500' },
  delivered:  { bg: 'bg-green-50 text-green-700 border-green-200 dark:bg-green-950/40 dark:text-green-300 dark:border-green-900', dot: 'bg-green-500' },
  cancelled:  { bg: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900', dot: 'bg-red-500' },
};

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  const diff = Date.now() - d.getTime();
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
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold', style.bg)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', style.dot)} />
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}

export default function OrdersPage() {
  const { data, isLoading, isError, refetch, isFetching } = useOrders();
  const [activeTab, setActiveTab] = useState<'ongoing' | 'history'>('ongoing');

  const orders = data?.orders ?? [];
  const activeOrders = orders.filter((o) => !['delivered', 'cancelled'].includes(o.status));
  const pastOrders = orders.filter((o) => ['delivered', 'cancelled'].includes(o.status));
  const displayedOrders = activeTab === 'ongoing' ? activeOrders : pastOrders;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="hidden lg:block">
        <CustomerNavbar />
      </div>

      {/* Mobile Top Bar (Figma My Orders_01) */}
      <header className="sticky top-0 z-30 bg-background/95 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-2xl items-center gap-3.5 px-5 pt-4 pb-2">
          <Link href="/" aria-label="Back to home">
            <motion.span
              whileTap={{ scale: 0.9 }}
              className="flex h-[45px] w-[45px] items-center justify-center rounded-full bg-muted text-foreground"
            >
              <UiIcon name="back" className="h-5 w-5" />
            </motion.span>
          </Link>
          <h1 className="font-display text-[18px] font-bold text-foreground">My Orders</h1>
        </div>
      </header>

      <RequireAuth
        gateIcon={ClipboardList}
        gateHeading="Sign in to view your orders"
        gateBody="Track your live pizza orders and reorder your favourites."
      >
        <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-32 pt-3 lg:pt-8">
          <div className="hidden lg:block mb-5">
            <h1 className="font-display text-2xl font-bold text-foreground">My Orders</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {orders.length > 0
                ? `${orders.length} order${orders.length !== 1 ? 's' : ''} total`
                : 'Track and manage your orders'}
            </p>
          </div>

          {/* Figma Ongoing / History Tabs */}
          <div className="mb-6 flex border-b border-border">
            {[
              { id: 'ongoing' as const, label: `Ongoing (${activeOrders.length})` },
              { id: 'history' as const, label: `History (${pastOrders.length})` },
            ].map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'relative flex-1 py-3 text-center font-display text-[14px] font-bold transition-colors',
                    selected ? 'text-[#FF7622]' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {tab.label}
                  {selected && (
                    <motion.span
                      layoutId="orders-tab-underline"
                      transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                      className="absolute inset-x-4 bottom-0 h-[2.5px] rounded-full bg-[#FF7622]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {isLoading ? (
            <div className="space-y-3.5" role="status" aria-label="Loading orders">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse rounded-[20px] border border-border bg-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 space-y-3">
                      <div className="h-4 w-36 rounded bg-muted" />
                      <div className="h-3 w-44 rounded bg-muted/70" />
                      <div className="h-3 w-52 rounded bg-muted/70" />
                    </div>
                    <div className="h-5 w-16 rounded bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          ) : isError ? (
            <div role="alert" className="mt-8 flex flex-col items-center gap-4 rounded-[20px] border border-border bg-card p-8 text-center">
              <AlertCircle className="h-10 w-10 text-destructive" />
              <div>
                <p className="text-base font-bold text-foreground">Couldn&apos;t load your orders</p>
                <p className="mt-1 text-sm text-muted-foreground">Check your connection and try again.</p>
              </div>
              <button
                type="button"
                onClick={() => refetch()}
                disabled={isFetching}
                className="inline-flex items-center gap-2 rounded-full bg-[#FF7622] px-6 py-2.5 text-sm font-bold text-white shadow-warm transition hover:opacity-95 disabled:opacity-50"
              >
                <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} /> Retry
              </button>
            </div>
          ) : displayedOrders.length === 0 ? (
            <EmptyState
              icon={<Package size={44} />}
              title={activeTab === 'ongoing' ? 'No ongoing orders' : 'No past orders yet'}
              description={
                activeTab === 'ongoing'
                  ? 'Place a fresh pizza or fast-food order to track it live here.'
                  : 'Your delivered and completed orders will appear here.'
              }
              action={
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 rounded-full bg-[#FF7622] px-6 py-3 text-sm font-bold text-white shadow-warm transition hover:opacity-95"
                >
                  Browse Restaurants
                </Link>
              }
            />
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="space-y-3.5"
              >
                {displayedOrders.map((order) => (
                  <OrderCard key={order.id} order={order} />
                ))}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </RequireAuth>

      <div className="hidden lg:block">
        <CustomerFooter />
      </div>
      <MobileBottomNav />
    </div>
  );
}

function OrderCard({
  order,
}: {
  order: {
    id: string;
    status: OrderStatus;
    totalAmount: string;
    createdAt: string;
    paymentType?: string | null;
    paymentTransactions?: { status: string; provider: string }[];
    items: { name: string }[];
    shop?: { profile?: { shopName?: string | null } | null } | null;
  };
}) {
  const latestTxn = order?.paymentTransactions?.[0];
  const isGatewayPayment = order.paymentType === 'jazzcash' || order.paymentType === 'easypaisa';
  const isPaid =
    isGatewayPayment &&
    (latestTxn?.status === 'succeeded' ||
      latestTxn?.status === 'completed' ||
      latestTxn?.status === 'confirmed');

  return (
    <Link
      href={`/orders/${order.id}`}
      className="group block rounded-[20px] border border-border/60 bg-card p-4 shadow-[0_8px_24px_rgba(150,150,154,0.1)] transition hover:border-primary/40 active:scale-[0.99]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate font-display text-[16px] font-bold text-foreground">
              {order.shop?.profile?.shopName ?? 'Shop'}
            </p>
            <StatusBadge status={order.status} />
          </div>
          <p className="mt-1.5 text-[12px] text-muted-foreground">
            {formatDate(order.createdAt)} · {formatTime(order.createdAt)}
          </p>
          <p className="mt-1 truncate text-[13px] text-muted-foreground">
            {order.items.map((i) => i.name).join(', ')}
          </p>
        </div>

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-muted-foreground">
              {PAYMENT_TYPE_LABELS[order.paymentType ?? ''] ?? order.paymentType}
            </span>
            {isGatewayPayment && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase',
                  isPaid
                    ? 'bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-300'
                    : 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
                )}
              >
                {isPaid ? 'Paid' : 'Pending'}
              </span>
            )}
          </div>
          <p className="font-display text-[16px] font-extrabold text-[#FF7622] tabular-nums">
            {formatCurrency(order.totalAmount)}
          </p>
          <ChevronRight className="h-4 w-4 text-muted-foreground/60 transition group-hover:translate-x-0.5 group-hover:text-[#FF7622]" />
        </div>
      </div>
    </Link>
  );
}
