'use client';

import { useMemo, useState, useEffect } from 'react';
import type { Order, OrderStatus } from '@/src/features/orders/schemas/orderSchemas';
import { formatPKR } from '@/src/features/home/utils/currency';
import SummaryCard from './SummaryCard';
import RevenueChart from './RevenueChart';
import OrdersChart from './OrdersChart';
import TopItemsChart from './TopItemsChart';
import PeakHoursHeatmap from './PeakHoursHeatmap';
import OrdersTablePanel from '@/src/features/home/components/OrdersTablePanel';
import { useLiveOrders } from '@/src/features/orders/hooks/useLiveOrders';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { useInventoryItems } from '@/src/features/inventory/hooks/useInventory';
import { useDashboardAnalytics } from '@/src/features/home/hooks/useDashboardAnalytics';
import { useUpdateOrderStatus } from '@/src/features/orders/hooks/useOrders';
import { getInventoryHealthStatus } from '@/src/features/inventory/utils/inventoryCalculations';
import ShopShareCard from '@/src/features/home/components/ShopShareCard';

import Link from 'next/link';
import { ShoppingBag, TrendingUp, DollarSign, RefreshCw, Inbox, Timer, QrCode, UtensilsCrossed } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const buildLastSevenDays = () => {
  const days: Array<{ key: string; label: string }> = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - offset);
    days.push({
      key: date.toISOString().slice(0, 10),
      label: date.toLocaleDateString([], { weekday: 'short' }),
    });
  }
  return days;
};

const buildPreviousSevenDays = () => {
  const days: Array<{ key: string; label: string }> = [];
  for (let offset = 13; offset >= 7; offset -= 1) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - offset);
    days.push({
      key: date.toISOString().slice(0, 10),
      label: date.toLocaleDateString([], { weekday: 'short' }),
    });
  }
  return days;
};

export default function DashboardContent() {
  const { shop } = useShop();
  const { orders, isLoading: isOrdersLoading, error: ordersError, refresh: refreshOrders } = useLiveOrders(shop?.id, { initialLimit: 200 });
  const { items, isLoading: isInventoryLoading, error: inventoryError } = useInventoryItems();
  const { data: analytics, isLoading: isAnalyticsLoading, error: analyticsError } = useDashboardAnalytics(30);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (!isOrdersLoading && !isAnalyticsLoading) {
      setLastUpdated(new Date());
    }
  }, [isOrdersLoading, isAnalyticsLoading, orders.length, analytics?.summary.totalOrders]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshOrders();
    setLastUpdated(new Date());
    setIsRefreshing(false);
  };

  const { mutate: updateStatus, isPending: isUpdatingOrder, currentMutation } = useUpdateOrderStatus();

  const handleStatusChange = (orderId: string, newStatus: OrderStatus) => {
    const order = orders.find((o) => o.id === orderId);
    if (order) {
      updateStatus(orderId, newStatus, order.status as OrderStatus);
    }
  };

  const [revenueFilter, setRevenueFilter] = useState('This Week');
  const [ordersFilter, setOrdersFilter] = useState('This Week');

  const buildDaysForPeriod = (period: string) => {
    const days: Array<{ key: string; label: string }> = [];
    let count = 7;
    if (period === 'Today') count = 1;
    else if (period === 'This Week') count = 7;
    else if (period === 'This Month') count = 30;
    else if (period === 'This Year' || period === 'All Time') count = 90;

    for (let offset = count - 1; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - offset);
      days.push({
        key: date.toISOString().slice(0, 10),
        label: count <= 7 ? date.toLocaleDateString([], { weekday: 'short' }) : date.toLocaleDateString([], { month: 'short', day: 'numeric' }),
      });
    }
    return days;
  };

  const revenueDays = useMemo(() => buildDaysForPeriod(revenueFilter), [revenueFilter]);
  const ordersDays = useMemo(() => buildDaysForPeriod(ordersFilter), [ordersFilter]);

  const todayKey = new Date().toISOString().slice(0, 10);
  const lastSevenDays = buildLastSevenDays();
  const previousSevenDays = buildPreviousSevenDays();

  const todayOrders = useMemo(() => 
    orders.filter((order) => (order.createdAt || '').slice(0, 10) === todayKey),
    [orders, todayKey]
  );
  
  const todayRevenue = useMemo(() => 
    todayOrders.reduce((sum, order) => sum + order.amount, 0),
    [todayOrders]
  );

  const activeOrders = useMemo(() => 
    orders.filter((order) => !['delivered', 'cancelled'].includes(order.status)).length,
    [orders]
  );

  const inventoryAlerts = useMemo(() => 
    items.filter((item) => {
      const status = getInventoryHealthStatus(item);
      return status === 'low' || status === 'out';
    }).length,
    [items]
  );

  const lastSevenDaysData = useMemo(() => {
    return lastSevenDays.map((day) => ({
      name: day.label,
      value: orders
        .filter((order) => (order.createdAt || '').slice(0, 10) === day.key)
        .reduce((sum, order) => sum + order.amount, 0),
    }));
  }, [orders, lastSevenDays]);

  const previousSevenDaysData = useMemo(() => {
    return previousSevenDays.map((day) => ({
      name: day.label,
      value: orders
        .filter((order) => (order.createdAt || '').slice(0, 10) === day.key)
        .reduce((sum, order) => sum + order.amount, 0),
    }));
  }, [orders, previousSevenDays]);

  const ordersLastSevenDays = useMemo(() => {
    return lastSevenDays.map((day) => 
      orders.filter((order) => (order.createdAt || '').slice(0, 10) === day.key).length
    );
  }, [orders, lastSevenDays]);

  const ordersPreviousSevenDays = useMemo(() => {
    return previousSevenDays.map((day) => 
      orders.filter((order) => (order.createdAt || '').slice(0, 10) === day.key).length
    );
  }, [orders, previousSevenDays]);

  const revenueChartData = useMemo(() => {
    return revenueDays.map((day) => ({
      name: day.label,
      value: orders
        .filter((order) => (order.createdAt || '').slice(0, 10) === day.key)
        .reduce((sum, order) => sum + order.amount, 0),
    }));
  }, [orders, revenueDays]);

  const ordersChartData = useMemo(() => {
    return ordersDays.map((day) => ({
      name: day.label,
      value: orders.filter((order) => (order.createdAt || '').slice(0, 10) === day.key).length,
    }));
  }, [orders, ordersDays]);

  const revenueTrend = useMemo(() => {
    const current = lastSevenDaysData.reduce((sum, d) => sum + d.value, 0);
    const previous = previousSevenDaysData.reduce((sum, d) => sum + d.value, 0);
    return { current, previous };
  }, [lastSevenDaysData, previousSevenDaysData]);

  const ordersTrend = useMemo(() => {
    const current = ordersLastSevenDays.reduce((sum, d) => sum + d, 0);
    const previous = ordersPreviousSevenDays.reduce((sum, d) => sum + d, 0);
    return { current, previous };
  }, [ordersLastSevenDays, ordersPreviousSevenDays]);



  const revenueData = revenueChartData;
  const ordersData = ordersChartData;

  const recentOrders = orders.slice(0, 8) as Order[];

  return (
    <div className="space-y-6 sm:space-y-8" role="main" aria-label="Overview dashboard">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-6">
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-2xl font-bold sm:font-black text-foreground tracking-tight">
            Overview
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground/60">
            <Timer className="h-3 w-3" />
            Updated {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>

        <ShopShareCard />
      </div>

      {/* Error banners */}
      {!!ordersError && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900/50 p-4 flex items-center justify-between">
          <p className="text-sm text-red-700 dark:text-red-400">Failed to load orders. {ordersError}</p>
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isRefreshing} aria-label="Retry loading orders">
            <RefreshCw className={cn("h-4 w-4 mr-1", isRefreshing && "animate-spin")} /> Retry
          </Button>
        </div>
      )}

      {!!inventoryError && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-900/50 p-4">
          <p className="text-sm text-amber-700 dark:text-amber-400">Inventory data unavailable. {inventoryError instanceof Error ? inventoryError.message : 'Unknown error'}</p>
        </div>
      )}

      {isOrdersLoading && isInventoryLoading ? (
        <div className="grid grid-cols-3 gap-3 sm:gap-4" role="status" aria-label="Loading metrics">
          {[1,2,3,4,5,6].map((i) => (
            <div key={i} className="rounded-xl border border-border/50 bg-background p-5 animate-pulse">
              <div className="h-3 w-20 bg-muted rounded mb-3" />
              <div className="h-7 w-16 bg-muted rounded" />
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <SummaryCard title="Active Orders" value={activeOrders.toLocaleString()} icon={<ShoppingBag className="h-5 w-5" />} color="blue" />
            <SummaryCard title="Today Orders" value={todayOrders.length.toLocaleString()} icon={<TrendingUp className="h-5 w-5" />} color="emerald" />
            <SummaryCard title="Today Revenue" value={formatPKR(todayRevenue)} icon={<DollarSign className="h-5 w-5" />} color="amber" />

            {isAnalyticsLoading ? (
              [1,2,3].map((i) => (
                <div key={`skel-a-${i}`} className="rounded-xl border border-border/50 bg-background p-5 animate-pulse">
                  <div className="h-3 w-24 bg-muted rounded mb-3" />
                  <div className="h-7 w-20 bg-muted rounded" />
                </div>
              ))
            ) : !!analyticsError ? (
              <div className="col-span-full rounded-xl border border-border/50 bg-background p-4 flex items-center justify-center gap-2" role="alert">
                <p className="text-sm text-muted-foreground">Analytics unavailable</p>
                <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
                  <RefreshCw className="h-3 w-3 mr-1" /> Retry
                </Button>
              </div>
            ) : !analytics ? (
              <div className="col-span-full rounded-xl border border-border/50 bg-background p-4 text-center">
                <p className="text-sm text-muted-foreground">Not enough data yet</p>
              </div>
            ) : (
              <>
                <SummaryCard title="Total Orders (30d)" value={analytics.summary.totalOrders.toLocaleString()} />
                <SummaryCard title="Total Revenue (30d)" value={formatPKR(analytics.summary.totalRevenue)} />
                <SummaryCard title="Avg Order Value (30d)" value={formatPKR(analytics.summary.avgOrderValue)} />
              </>
            )}
          </div>

          {isOrdersLoading ? (
            <div className="mt-6 sm:mt-8 grid grid-cols-1 gap-4 sm:gap-6" role="status" aria-label="Loading charts">
              <div className="rounded-xl border border-border/50 bg-background animate-pulse h-72" />
              <div className="rounded-xl border border-border/50 bg-background animate-pulse h-72" />
            </div>
          ) : orders.length === 0 && !ordersError ? (
            <div role="status" aria-label="No orders found" className="mt-6 sm:mt-8 flex flex-col items-center justify-center py-16 text-center">
              <Inbox className="h-12 w-12 text-muted-foreground/40 mb-4" />
              <p className="text-lg font-medium text-muted-foreground">No orders yet</p>
              <p className="text-sm text-muted-foreground/60 mt-1 mb-6 max-w-sm">Orders will appear here once customers start placing them. Share your menu with customers to get started.</p>
              <div className="flex flex-col sm:flex-row gap-3">
                <Link
                  href="/dashboard/menu"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:brightness-110 transition-all"
                >
                  <UtensilsCrossed className="h-4 w-4" />
                  Set Up Menu
                </Link>
                <Button variant="outline" size="default" className="gap-2" asChild>
                  <Link href="/dashboard/settings">
                    <QrCode className="h-4 w-4" />
                    Share QR Code
                  </Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-6 sm:mt-8 grid grid-cols-1 gap-4 sm:gap-6">
              <RevenueChart data={revenueData} value={formatPKR(todayRevenue)} trend={revenueTrend} currentFilter={revenueFilter} onFilterChange={setRevenueFilter} />
              <OrdersChart data={ordersData} value={todayOrders.length.toLocaleString()} trend={ordersTrend} currentFilter={ordersFilter} onFilterChange={setOrdersFilter} />
            </div>
          )}
        </>
      )}

      {/* Analytics Charts Section */}
      {analytics && !isAnalyticsLoading && !analyticsError && (
        <section aria-label="30-day analytics charts">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            <TopItemsChart data={analytics.topItems} />
            <PeakHoursHeatmap data={analytics.peakHours} />
          </div>
        </section>
      )}

      <OrdersTablePanel
        orders={recentOrders}
        variant="dashboard"
        title="Recent Orders"
        isLoading={isOrdersLoading || isInventoryLoading}
        onStatusChange={handleStatusChange}
        isUpdatingOrder={isUpdatingOrder}
        currentUpdatingOrder={currentMutation?.orderId}
      />
    </div>
  );
}
