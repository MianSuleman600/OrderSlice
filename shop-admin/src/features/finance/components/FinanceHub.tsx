'use client';

import { useState } from 'react';
import { ArrowDownToLine, Landmark, ShoppingCart, WalletCards, RotateCcw, Users, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import MetricCard from '@/components/admin/MetricCard';
import PageHeader from '@/components/admin/PageHeader';
import ShopFilter from '@/components/admin/ShopFilter';
import { LoadingInline } from '@/components/ui/loading';
import { useAdminFinance } from '@/hooks/useAdminFinance';
import { formatCurrencyPKR } from '@/lib/formatters';
import type { SettlementStatus } from '@/hooks/useAdminFinance';

const STATUS_STYLES: Record<SettlementStatus, string> = {
  pending: 'bg-secondary/15 text-secondary-foreground border-border',
  processing: 'bg-primary/10 text-primary border-primary/20',
  paid: 'bg-accent/10 text-accent border-accent/20',
  failed: 'bg-destructive/10 text-destructive border-destructive/20',
};

export default function FinanceHub() {
  const [selectedShop, setSelectedShop] = useState('all');
  const { data, isLoading, isError, refetch } = useAdminFinance(selectedShop !== 'all' ? selectedShop : undefined);
  const totalGrossSales = data?.summary.totalGrossSales ?? 0;
  const totalOrders = data?.summary.totalOrders ?? 0;
  const totalPendingPayouts = data?.summary.totalPendingPayouts ?? 0;
  const paidSettlements = data?.summary.paidSettlements ?? 0;
  const subscriptionRevenue = data?.summary.subscriptionRevenue ?? 0;
  const activeSubscriptions = data?.summary.activeSubscriptions ?? 0;
  const settlementRecords = data?.settlements ?? [];

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Finance Hub"
        title="Platform Finance"
        description="Monitor sales, settlements, payout readiness, and the financial health of the operator side."
      />

      <div className="flex items-center gap-4">
        <ShopFilter value={selectedShop} onChange={setSelectedShop} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {isLoading ? (
          <>
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="rounded-2xl border border-border bg-card p-5 animate-pulse">
                <div className="h-3 w-20 rounded bg-muted mb-3" />
                <div className="h-7 w-28 rounded bg-muted" />
              </div>
            ))}
          </>
        ) : (
          <>
            <MetricCard label="Gross Sales" value={formatCurrencyPKR(totalGrossSales)} helper="Platform sales volume in current cycle" icon={Landmark} />
            <MetricCard label="Total Orders" value={totalOrders.toString()} helper="Delivered orders in the cycle" icon={ShoppingCart} />
            <MetricCard label="Subscription Revenue" value={formatCurrencyPKR(subscriptionRevenue)} helper="Revenue from active subscriptions" icon={CreditCard} />
            <MetricCard label="Active Subscribers" value={activeSubscriptions.toString()} helper="Shops with active subscription" icon={Users} />
            <MetricCard label="Pending Payouts" value={formatCurrencyPKR(totalPendingPayouts)} helper="Still awaiting release or review" icon={WalletCards} />
            <MetricCard label="Settled Shops" value={paidSettlements.toString()} helper="Successfully paid in the cycle" icon={ArrowDownToLine} />
          </>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-sm font-black uppercase tracking-widest text-muted-foreground">Settlement Queue</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead>
              <tr className="border-b border-border bg-muted/30 text-left text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                <th className="px-5 py-4">Settlement</th>
                <th className="px-5 py-4">Shop</th>
                <th className="px-5 py-4 text-right">Gross</th>
                <th className="px-5 py-4 text-right">Orders</th>
                <th className="px-5 py-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center">
                    <LoadingInline label="Loading finance data..." />
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <p className="text-sm text-destructive">Unable to load finance data</p>
                      <Button variant="outline" size="sm" onClick={() => refetch()}>
                        <RotateCcw className="h-3.5 w-3.5 mr-1" /> Retry
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : settlementRecords.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-muted-foreground">
                    No settlements yet for this period.
                  </td>
                </tr>
              ) : settlementRecords.map((record) => (
                <tr key={record.id} className="hover:bg-muted/20">
                  <td className="px-5 py-4">
                    <p className="text-sm font-bold text-foreground">{record.id}</p>
                    <p className="text-xs text-muted-foreground">{record.period}</p>
                  </td>
                  <td className="px-5 py-4 text-sm font-medium text-foreground">{record.shopName}</td>
                  <td className="px-5 py-4 text-right text-sm text-foreground">{formatCurrencyPKR(record.totalAmount)}</td>
                  <td className="px-5 py-4 text-right text-sm font-medium text-primary">{record.orders}</td>
                  <td className="px-5 py-4">
                    <span className={`rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase tracking-tight ${STATUS_STYLES[record.status]}`}>
                      {record.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
