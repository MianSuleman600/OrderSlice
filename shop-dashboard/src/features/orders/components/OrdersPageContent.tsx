'use client';

import { Suspense, useState } from 'react';
import { useRouter } from 'next/navigation';
import OrdersTablePanel from "@/src/features/home/components/OrdersTablePanel";
import { OrdersKanbanBoard } from '../components/OrdersKanbanBoard';
import { SuspenseFallback } from '@/components/ui/loading';
import { useLiveOrders } from '../hooks/useLiveOrders';
import { useShop } from '../../auth/hooks/useShop';
import { useUpdateOrderStatus } from '../hooks/useOrders';
import { OrderStatus } from '../schemas/orderSchemas';
import { LayoutGrid, List } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type ViewMode = 'table' | 'kanban';

export default function MyOrdersPage() {
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const { shop } = useShop();
  const { orders, isLoading, error } = useLiveOrders(shop?.id, { initialLimit: 100 });
  const { mutate: updateStatus, isPending: isUpdatingOrder, currentMutation } = useUpdateOrderStatus();
  const router = useRouter();

  const handleStatusChange = (orderId: string, newStatus: OrderStatus) => {
    const currentOrder = orders.find(o => o.id === orderId);
    if (currentOrder) {
      updateStatus(orderId, newStatus, currentOrder.status);
    }
  };

  const handleViewDetails = (id: string) => {
    router.push(`/dashboard/orders/${id}`);
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* View Toggle Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-primary animate-pulse" />
          <p className="text-xs sm:text-[10px] font-black uppercase tracking-wider sm:tracking-[0.3em] text-primary">Live Transaction Stream</p>
        </div>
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
            <List className="h-4 w-4 mr-1" />
            <span className="sm:hidden">List</span>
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
            <LayoutGrid className="h-4 w-4 mr-1" />
            Board
          </Button>
        </div>
      </div>

      <Suspense
        fallback={
          <SuspenseFallback
            minHeightClassName="h-64"
            className="rounded-xl border border-border bg-card/40"
          />
        }
      >
        {error ? (
          <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
            Failed to load live orders: {error}
          </div>
        ) : viewMode === 'kanban' ? (
          <div className="rounded-2xl border border-border bg-card p-4 overflow-hidden">
            <OrdersKanbanBoard
              orders={orders}
              onStatusChange={handleStatusChange}
              isUpdatingOrder={isUpdatingOrder}
              currentUpdatingOrder={currentMutation?.orderId}
              onViewDetails={handleViewDetails}
            />
          </div>
        ) : (
          <OrdersTablePanel
            orders={orders}
            title="My Orders"
            variant="full"
            isLoading={isLoading}
            onStatusChange={handleStatusChange}
            isUpdatingOrder={isUpdatingOrder}
            currentUpdatingOrder={currentMutation?.orderId}
          />
        )}
      </Suspense>
    </div>
  );
}

