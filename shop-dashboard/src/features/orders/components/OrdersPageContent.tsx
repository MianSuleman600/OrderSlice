'use client';

import { useState, useCallback, useMemo } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import OrdersTablePanel from "@/src/features/home/components/OrdersTablePanel";
import { OrdersKanbanBoard } from '../components/OrdersKanbanBoard';
import { useLiveOrders } from '../hooks/useLiveOrders';
import { useShop } from '../../auth/hooks/useShop';
import { useUpdateOrderStatus } from '../hooks/useOrders';
import { OrderStatus } from '../schemas/orderSchemas';
import { LayoutGrid, List, Wifi, WifiOff, RefreshCw, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';

type ViewMode = 'table' | 'kanban';

const STATUS_OPTIONS = [
  { value: 'new', label: 'New' },
  { value: 'accepted', label: 'Confirmed' },
  { value: 'preparing', label: 'Preparing' },
  { value: 'ready', label: 'Ready' },
  { value: 'dispatched', label: 'Dispatched' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

const TYPE_OPTIONS = [
  { value: 'delivery', label: 'Delivery' },
  { value: 'takeaway', label: 'Takeaway' },
  { value: 'dine-in', label: 'Dine In' },
  { value: 'online', label: 'Online' },
];

export default function MyOrdersPage() {
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const { shop } = useShop();
  const { orders, isLoading, error, status: connectionStatus } = useLiveOrders(shop?.id, { initialLimit: 100 });
  const { mutate: updateStatus, isPending: isUpdatingOrder, currentMutation } = useUpdateOrderStatus();
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const query = searchParams.get('query') || '';
  const activeStatuses = searchParams.get('status')?.split(',').filter(Boolean) || [];
  const activeTypes = searchParams.get('type')?.split(',').filter(Boolean) || [];

  const setFilter = useCallback((key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(key, value);
    router.push(`${pathname}?${params.toString()}`);
  }, [searchParams, router, pathname]);

  const toggleArrayFilter = useCallback((key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    const current = params.get(key)?.split(',').filter(Boolean) || [];
    const next = current.includes(value)
      ? current.filter(v => v !== value)
      : [...current, value];
    if (next.length > 0) {
      params.set(key, next.join(','));
    } else {
      params.delete(key);
    }
    router.push(`${pathname}?${params.toString()}`);
  }, [searchParams, router, pathname]);

  const clearFilters = useCallback(() => {
    router.push(pathname);
  }, [router, pathname]);

  const handleStatusChange = (orderId: string, newStatus: OrderStatus) => {
    const currentOrder = orders.find(o => o.id === orderId);
    if (currentOrder) {
      updateStatus(orderId, newStatus, currentOrder.status);
    }
  };

  const handleViewDetails = (id: string) => {
    router.push(`/dashboard/orders/${id}`);
  };

  const hasActiveFilters = query || activeStatuses.length > 0 || activeTypes.length > 0;

  // Apply the URL-driven filters to the live order list (previously the filter
  // controls only updated the URL and never actually filtered the data).
  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (activeStatuses.length > 0 && !activeStatuses.includes(order.status)) return false;
      if (activeTypes.length > 0 && !activeTypes.includes(order.orderType)) return false;
      if (q) {
        const haystack = [
          order.id,
          order.customerName,
          order.customerPhone,
          order.tableNumber,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [orders, query, activeStatuses, activeTypes]);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <ConnectionBadge status={connectionStatus} />
          <p className="text-[10px] font-black uppercase tracking-widest text-primary">Orders</p>
          {connectionStatus === 'fallback' && (
            <span className="text-[10px] text-amber-600 font-bold animate-pulse">Polling</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-xs"
            onClick={() => router.refresh()}
          >
            <RefreshCw className="h-3.5 w-3.5 mr-1" />
            Refresh
          </Button>
          <div className="flex items-center gap-1 p-1 bg-muted/50 rounded-lg" role="radiogroup" aria-label="View mode">
            <Button
              variant={viewMode === 'table' ? 'default' : 'ghost'}
              size="sm"
              role="radio"
              aria-checked={viewMode === 'table'}
              className={cn(
                'h-8 px-2 sm:px-3 text-xs sm:text-[10px] font-black uppercase tracking-wider',
                viewMode === 'table' && 'bg-primary text-primary-foreground'
              )}
              onClick={() => setViewMode('table')}
            >
              <List className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">Table</span>
            </Button>
            <Button
              variant={viewMode === 'kanban' ? 'default' : 'ghost'}
              size="sm"
              role="radio"
              aria-checked={viewMode === 'kanban'}
              className={cn(
                'h-8 px-2 sm:px-3 text-xs sm:text-[10px] font-black uppercase tracking-wider',
                viewMode === 'kanban' && 'bg-primary text-primary-foreground'
              )}
              onClick={() => setViewMode('kanban')}
            >
              <LayoutGrid className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">Board</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Search + Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by order ID or customer name..."
            value={query}
            onChange={(e) => setFilter('query', e.target.value)}
            className="pl-9 h-9 text-sm"
          />
          {query && (
            <button
              onClick={() => router.push(pathname)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_OPTIONS.map(opt => (
            <button
              key={opt.value}
              onClick={() => toggleArrayFilter('status', opt.value)}
              className={cn(
                'px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border transition-colors',
                activeStatuses.includes(opt.value)
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card text-muted-foreground border-border hover:bg-muted'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="w-px h-6 bg-border self-center mx-1 hidden sm:block" />
        <div className="flex flex-wrap gap-1.5">
          {TYPE_OPTIONS.map(opt => (
            <button
              key={opt.value}
              onClick={() => toggleArrayFilter('type', opt.value)}
              className={cn(
                'px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border transition-colors',
                activeTypes.includes(opt.value)
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card text-muted-foreground border-border hover:bg-muted'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {hasActiveFilters && (
          <button
            onClick={clearFilters}
            className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border border-destructive/30 text-destructive hover:bg-destructive/5"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Content */}
      {error ? (
        <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
          Failed to load orders: {error}
        </div>
      ) : viewMode === 'kanban' ? (
        <div className="rounded-2xl border border-border bg-card p-4 overflow-hidden">
          <OrdersKanbanBoard
            orders={filteredOrders}
            onStatusChange={handleStatusChange}
            isUpdatingOrder={isUpdatingOrder}
            currentUpdatingOrder={currentMutation?.orderId}
            onViewDetails={handleViewDetails}
          />
        </div>
      ) : (
        <OrdersTablePanel
          orders={filteredOrders}
          title="Orders"
          variant="full"
          isLoading={isLoading}
          onStatusChange={handleStatusChange}
          isUpdatingOrder={isUpdatingOrder}
          currentUpdatingOrder={currentMutation?.orderId}
        />
      )}
    </div>
  );
}

function ConnectionBadge({ status }: { status: string }) {
  if (status === 'live') {
    return (
      <span className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-600">
        <Wifi className="h-3 w-3" />
        <span className="hidden sm:inline">Live</span>
      </span>
    );
  }
  if (status === 'fallback') {
    return (
      <span className="flex items-center gap-1.5 text-[10px] font-bold text-amber-600">
        <RefreshCw className="h-3 w-3 animate-spin" />
        <span className="hidden sm:inline">Polling</span>
      </span>
    );
  }
  if (status === 'connecting') {
    return (
      <span className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground">
        <RefreshCw className="h-3 w-3 animate-spin" />
        <span className="hidden sm:inline">Connecting</span>
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-[10px] font-bold text-destructive">
      <WifiOff className="h-3 w-3" />
      <span className="hidden sm:inline">Offline</span>
    </span>
  );
}
