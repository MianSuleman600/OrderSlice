'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, Warehouse, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { useInventory } from '@/src/features/inventory/hooks/useInventory';
import { InventoryFilters } from '@/src/features/inventory/components/inventory/InventoryFilters';
import { MemoizedInventoryStats } from '@/src/features/inventory/components/inventory/InventoryStats';
import { MemoizedInventoryTable } from '@/src/features/inventory/components/inventory/InventoryTable';
import { StockAdjustmentDialog } from '@/src/features/inventory/components/inventory/StockAdjustmentDialog';
import { InventoryItemDialog } from '@/src/features/inventory/components/inventory/InventoryItemDialog';
import { MemoizedMovementHistoryTable } from '@/src/features/inventory/components/inventory/MovementHistoryTable';
import { InventoryFilters as InventoryFiltersType, InventoryItem } from '@/src/features/inventory/types';
import {
  InventoryItemFormData,
  InventoryItemUpdateFormData,
  StockAdjustmentFormData,
} from '@/src/features/inventory/schemas/inventorySchemas';
import { LoadingInline, LoadingState } from '@/components/ui/loading';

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

      {/* --- Stats Grid --- */}
      <MemoizedInventoryStats items={items} />

      {/* --- Filters Area --- */}
      <div className="bg-card border border-border rounded-xl sm:rounded-2xl p-2 sm:p-1 shadow-sm">
        <InventoryFilters filters={filters} onChange={setFilters} />
      </div>

      {/* --- Main Table Section --- */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-2">
          <h3 className="font-black text-xs uppercase tracking-widest text-muted-foreground">
            Stock Registry
          </h3>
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
