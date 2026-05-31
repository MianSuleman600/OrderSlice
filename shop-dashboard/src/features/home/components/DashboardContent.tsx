'use client';

import { useMemo, useState, useEffect } from 'react';
import type { Order, OrderStatus } from '@/src/features/orders/schemas/orderSchemas';
import { formatPKR } from '@/src/features/home/utils/currency';
import MetricsCards, { MetricItem } from './MetricsCards';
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
import { ShoppingBag, AlertTriangle, TrendingUp, DollarSign, Loader2, RefreshCw, Inbox, Timer } from 'lucide-react';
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
  }, [isOrdersLoading, isAnalyticsLoading]);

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

  const metrics: MetricItem[] = [
    { 
      id: '1', 
      title: 'Active Orders', 
      value: activeOrders.toLocaleString(),
      icon: <ShoppingBag className="h-5 w-5" />,
      sparkline: ordersLastSevenDays,
      trend: ordersTrend,
      color: 'blue',
    },
    { 
      id: '2', 
      title: inventoryAlerts > 0 ? 'Inventory Alerts' : 'Stock Status', 
      value: inventoryAlerts.toLocaleString(),
      icon: <AlertTriangle className="h-5 w-5" />,
      color: inventoryAlerts > 0 ? 'red' : 'default',
    },
    { 
      id: '3', 
      title: 'Today Orders', 
      value: todayOrders.length.toLocaleString(),
      icon: <TrendingUp className="h-5 w-5" />,
      sparkline: ordersLastSevenDays,
      trend: ordersTrend,
      color: 'emerald',
    },
    { 
      id: '4', 
      title: 'Today Revenue', 
      value: formatPKR(todayRevenue),
      icon: <DollarSign className="h-5 w-5" />,
      sparkline: lastSevenDaysData.map(d => d.value),
      trend: revenueTrend,
      color: 'amber',
    },
  ];

  const revenueData = revenueChartData;
  const ordersData = ordersChartData;

  const recentOrders = orders.slice(0, 8) as Order[];

  const hasOrdersError = !!ordersError;
  const hasInventoryError = !!inventoryError;
  const hasAnalyticsError = !!analyticsError;

  return (
    <div className="space-y-6 sm:space-y-8" role="main" aria-label="Overview dashboard">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 sm:gap-6">
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-2xl font-bold sm:font-black text-foreground tracking-tight">
            Overview
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live order and inventory snapshot for the shop manager.
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground/60">
            <Timer className="h-3 w-3" />
            Last updated: {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
      </div>

      {/* Error banners */}
      {hasOrdersError && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900/50 p-4 flex items-center justify-between">
          <p className="text-sm text-red-700 dark:text-red-400">Failed to load orders. {ordersError}</p>
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isRefreshing} aria-label="Retry loading orders">
            <RefreshCw className={cn("h-4 w-4 mr-1", isRefreshing && "animate-spin")} /> Retry
          </Button>
        </div>
      )}

      {hasInventoryError && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-900/50 p-4">
          <p className="text-sm text-amber-700 dark:text-amber-400">Inventory data unavailable. {inventoryError instanceof Error ? inventoryError.message : 'Unknown error'}</p>
        </div>
      )}

      <MetricsCards data={metrics} />

      {isOrdersLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:gap-6" role="status" aria-label="Loading charts">
          <div className="rounded-xl border border-border/50 bg-background animate-pulse h-72" />
          <div className="rounded-xl border border-border/50 bg-background animate-pulse h-72" />
        </div>
      ) : orders.length === 0 && !hasOrdersError ? (
        <div role="status" aria-label="No orders found" className="flex flex-col items-center justify-center py-16 text-center">
          <Inbox className="h-12 w-12 text-muted-foreground/40 mb-4" />
          <p className="text-lg font-medium text-muted-foreground">No orders yet</p>
          <p className="text-sm text-muted-foreground/60 mt-1">Orders will appear here once customers start placing them.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:gap-6">
          <RevenueChart data={revenueData} value={formatPKR(todayRevenue)} trend={revenueTrend} currentFilter={revenueFilter} onFilterChange={setRevenueFilter} />
          <OrdersChart data={ordersData} value={todayOrders.length.toLocaleString()} trend={ordersTrend} currentFilter={ordersFilter} onFilterChange={setOrdersFilter} />
        </div>
      )}

      {/* Analytics Section */}
      <section aria-label="30-day analytics">
        {isAnalyticsLoading ? (
          <div className="space-y-4" role="status" aria-label="Loading analytics">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[1,2,3].map((i) => (
                <div key={i} className="rounded-xl border border-border/50 bg-background p-5 animate-pulse">
                  <div className="h-3 w-24 bg-muted rounded mb-3" />
                  <div className="h-7 w-20 bg-muted rounded" />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
              <div className="rounded-xl border border-border/50 bg-background p-5 animate-pulse h-64" />
              <div className="rounded-xl border border-border/50 bg-background p-5 animate-pulse h-64" />
            </div>
          </div>
        ) : hasAnalyticsError ? (
          <div role="alert" className="rounded-xl border border-border/50 bg-background p-6 text-center">
            <p className="text-sm text-muted-foreground">Analytics data is temporarily unavailable.</p>
          </div>
        ) : analytics ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-border/50 bg-background p-5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">Total Orders (30d)</p>
                <p className="mt-1 text-2xl font-bold text-foreground">{analytics.summary.totalOrders.toLocaleString()}</p>
              </div>
              <div className="rounded-xl border border-border/50 bg-background p-5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">Total Revenue (30d)</p>
                <p className="mt-1 text-2xl font-bold text-foreground">{formatPKR(analytics.summary.totalRevenue)}</p>
              </div>
              <div className="rounded-xl border border-border/50 bg-background p-5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">Avg Order Value</p>
                <p className="mt-1 text-2xl font-bold text-foreground">{formatPKR(analytics.summary.avgOrderValue)}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
              <TopItemsChart data={analytics.topItems} />
              <PeakHoursHeatmap data={analytics.peakHours} />
            </div>
          </>
        ) : null}
      </section>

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
