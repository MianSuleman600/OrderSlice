'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, Warehouse, ArrowRight, AlertTriangle } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { useInventory } from '@/src/features/inventory/hooks/useInventory';
import { InventoryFilters } from '@/src/features/inventory/components/inventory/InventoryFilters';
import { MemoizedInventoryStats } from '@/src/features/inventory/components/inventory/InventoryStats';
import { MemoizedInventoryTable } from '@/src/features/inventory/components/inventory/InventoryTable';
import { StockAdjustmentDialog } from '@/src/features/inventory/components/inventory/StockAdjustmentDialog';
import { InventoryItemDialog } from '@/src/features/inventory/components/inventory/InventoryItemDialog';
import { MemoizedMovementHistoryTable } from '@/src/features/inventory/components/inventory/MovementHistoryTable';
import { inventoryService } from '@/src/features/inventory/services/inventoryService';
import { InventoryFilters as InventoryFiltersType, InventoryItem } from '@/src/features/inventory/types';
import {
  InventoryItemFormData,
  InventoryItemUpdateFormData,
  StockAdjustmentFormData,
} from '@/src/features/inventory/schemas/inventorySchemas';
import { LoadingInline, LoadingState } from '@/components/ui/loading';
import { cn } from '@/lib/utils';

export default function InventoryPage() {
  const { shop, isLoading: isShopLoading } = useShop();
  const [filters, setFilters] = useState<InventoryFiltersType>({
    search: '',
    category: 'all',
    status: 'all',
    includeInactive: false,
  });

  const [adjustDialogOpen, setAdjustDialogOpen] = useState(false);
  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);

  const {
    items,
    movements,
    isLoading,
    isMovementsLoading,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    createInventoryItem,
    updateInventoryItem,
    adjustStock,
    isCreating,
    isUpdating,
    isAdjusting,
  } = useInventory(filters);

  // Same query key as InventoryStats — React Query deduplicates the request
  const { data: overallStats } = useQuery({
    queryKey: ['inventory', 'stats'],
    queryFn: () => inventoryService.getInventoryStats(),
    staleTime: 30_000,
  });

  const lowCount = overallStats?.lowStock ?? 0;
  const outCount = overallStats?.outOfStock ?? 0;
  const showAlert = outCount > 0 || lowCount > 0;

  const itemMap = useMemo(() => {
    const map = new Map<string, InventoryItem>();
    for (const item of items) {
      map.set(item.id, item);
    }
    return map;
  }, [items]);

  const handleAdd = useCallback(() => {
    setSelectedItem(null);
    setItemDialogOpen(true);
  }, []);

  const handleEdit = useCallback((item: InventoryItem) => {
    setSelectedItem(item);
    setItemDialogOpen(true);
  }, []);

  const handleAdjust = useCallback((item: InventoryItem) => {
    setSelectedItem(item);
    setAdjustDialogOpen(true);
  }, []);

  const handleCreate = useCallback((data: InventoryItemFormData) => {
    createInventoryItem(data, {
      onSuccess: () => setItemDialogOpen(false),
    });
  }, [createInventoryItem]);

  const handleUpdate = useCallback((id: string, data: InventoryItemUpdateFormData) => {
    updateInventoryItem({ id, data }, {
      onSuccess: () => setItemDialogOpen(false),
    });
  }, [updateInventoryItem]);

  const handleSubmitAdjustment = useCallback((itemId: string, data: StockAdjustmentFormData) => {
    adjustStock({ id: itemId, data }, {
      onSuccess: () => setAdjustDialogOpen(false),
    });
  }, [adjustStock]);

  const handleFilterStatus = useCallback((status: string) => {
    setFilters((f) => ({ ...f, status: status as InventoryFiltersType['status'] }));
  }, []);

  if (isShopLoading || !shop) {
    return (
      <LoadingState
        className="min-h-[60vh] p-6"
        label="Loading inventory..."
        description="Synchronizing stock."
      />
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 pb-20 sm:pb-10">

      {/* --- Responsive Header Section --- */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 sm:gap-6">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-primary/10 text-[10px] font-black uppercase tracking-[0.15em] text-primary">
            <Warehouse className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Central Warehouse</span>
            <span className="sm:hidden">Warehouse</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold sm:font-black tracking-tight text-foreground">
            Inventory
          </h1>
          <p className="text-sm text-muted-foreground max-w-md font-medium leading-relaxed">
            Manage ingredients and packaging. Track stock levels.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="flex-1 sm:flex-none h-10 sm:h-11 rounded-lg sm:rounded-xl border-border hover:bg-muted font-bold text-xs uppercase tracking-widest"
            asChild
          >
            <Link href="/dashboard/inventory/recipes">
              <span className="hidden sm:inline">Recipes & Modifiers</span>
              <span className="sm:hidden">Recipes</span>
            </Link>
          </Button>
          <Button
            onClick={handleAdd}
            className="flex-1 sm:flex-none h-10 sm:h-11 rounded-lg sm:rounded-xl bg-primary hover:opacity-90 text-primary-foreground font-bold text-xs uppercase tracking-widest"
          >
            <Plus className="w-4 h-4 mr-1 sm:mr-2" />
            <span className="sm:hidden">Add</span>
            <span className="hidden sm:inline">Add Item</span>
          </Button>
        </div>
      </div>

      <hr className="border-border/60" />

      {/* --- Critical Stock Alert Banner --- */}
      {showAlert && (
        <div className={cn(
          'flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border px-4 py-3',
          outCount > 0
            ? 'border-destructive/30 bg-destructive/5 dark:border-destructive/20 dark:bg-destructive/10'
            : 'border-amber-300/60 bg-amber-50 dark:border-amber-700/40 dark:bg-amber-900/10',
        )}>
          <div className="flex items-center gap-2.5">
            <AlertTriangle className={cn(
              'h-4 w-4 shrink-0',
              outCount > 0 ? 'text-destructive' : 'text-amber-600 dark:text-amber-400',
            )} />
            <p className={cn(
              'text-sm font-medium',
              outCount > 0 ? 'text-destructive' : 'text-amber-800 dark:text-amber-300',
            )}>
              {outCount > 0 && (
                <><strong>{outCount}</strong> item{outCount !== 1 ? 's' : ''} out of stock</>
              )}
              {outCount > 0 && lowCount > 0 && ' · '}
              {lowCount > 0 && (
                <><strong>{lowCount}</strong> running low</>
              )}
              {' — orders may be affected'}
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            {outCount > 0 && (
              <Button
                size="sm"
                variant="outline"
                className="border-destructive/30 text-destructive hover:bg-destructive/5 text-[11px] font-bold uppercase tracking-widest h-8"
                onClick={() => handleFilterStatus('out')}
              >
                View out of stock
              </Button>
            )}
            {lowCount > 0 && outCount === 0 && (
              <Button
                size="sm"
                variant="outline"
                className="border-amber-400/50 text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:border-amber-700/50 text-[11px] font-bold uppercase tracking-widest h-8"
                onClick={() => handleFilterStatus('low')}
              >
                View low stock
              </Button>
            )}
          </div>
        </div>
      )}

      {/* --- Stats Grid (clickable cards) --- */}
      <MemoizedInventoryStats
        items={items}
        activeStatus={filters.status}
        onFilterStatus={handleFilterStatus}
      />

      {/* --- Filters Area --- */}
      <div className="bg-card border border-border rounded-xl sm:rounded-2xl p-3 sm:p-4 shadow-sm">
        <InventoryFilters
          filters={filters}
          onChange={setFilters}
          lowCount={lowCount}
          outCount={outCount}
        />
      </div>

      {/* --- Main Table Section --- */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-2">
          <h3 className="font-black text-xs uppercase tracking-widest text-muted-foreground">
            Stock Registry
          </h3>
          {filters.status !== 'all' && (
            <button
              type="button"
              onClick={() => setFilters((f) => ({ ...f, status: 'all' }))}
              className="text-[10px] font-bold uppercase tracking-widest text-primary hover:underline"
            >
              Clear filter
            </button>
          )}
        </div>

        {isLoading ? (
          <div className="bg-card border border-border rounded-3xl p-16 text-center">
            <LoadingState
              size="md"
              label="Fetching items..."
              className="py-4"
              spinnerClassName="text-primary/50"
            />
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
            <MemoizedInventoryTable items={items} onAdjust={handleAdjust} onEdit={handleEdit} />
          </div>
        )}

        {!isLoading && hasNextPage && (
          <div className="flex justify-center pt-2">
            <Button
              variant="outline"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              className="h-10 rounded-lg sm:rounded-xl border-border hover:bg-muted font-bold text-xs uppercase tracking-widest"
            >
              {isFetchingNextPage ? (
                <LoadingInline label="Loading..." size="sm" />
              ) : (
                'Load More'
              )}
            </Button>
          </div>
        )}
      </div>

      {/* --- Movement History Section --- */}
      <div className="space-y-4 pt-4">
        <div className="flex items-center justify-between px-2">
          <h3 className="font-black text-xs uppercase tracking-widest text-muted-foreground">
            Recent Movements
          </h3>
          <Button variant="ghost" size="sm" className="text-[10px] uppercase font-black tracking-tighter text-primary">
            View All <ArrowRight className="w-3 h-3 ml-1" />
          </Button>
        </div>

        {isMovementsLoading ? (
          <div className="h-32 flex items-center justify-center bg-muted/20 rounded-2xl border border-border border-dashed">
            <LoadingInline
              label="Loading logs..."
              size="sm"
              textClassName="text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
            />
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
            <MemoizedMovementHistoryTable movements={movements} itemMap={itemMap} />
          </div>
        )}
      </div>

      {/* --- Dialogs --- */}
      <StockAdjustmentDialog
        open={adjustDialogOpen}
        onOpenChange={setAdjustDialogOpen}
        item={selectedItem}
        isSubmitting={isAdjusting}
        onSubmit={handleSubmitAdjustment}
      />

      <InventoryItemDialog
        open={itemDialogOpen}
        onOpenChange={setItemDialogOpen}
        item={selectedItem}
        isSubmitting={isCreating || isUpdating}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
      />
    </div>
  );
}
