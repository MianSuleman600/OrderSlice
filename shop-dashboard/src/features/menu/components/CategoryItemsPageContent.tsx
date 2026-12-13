'use client';

import { ReactNode, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useMenuItems } from '@/src/features/menu/hooks/useMenuItems';
import { useCategories } from '@/src/features/menu/hooks/useCategories';
import { ItemGrid } from '@/src/features/menu/components/item/ItemGrid';
import { ItemFormDialog } from '@/src/features/menu/components/item/ItemFormDialog';
import { DeleteItemDialog } from '@/src/features/menu/components/item/DeleteItemDialog';
import { MenuItem } from '@/src/features/menu/types';
import { MenuItemFormData } from '@/src/features/menu/schemas/itemSchemas';
import { useInventoryRecipeSync } from '@/src/features/inventory/hooks/useInventory';
import { buildMenuItemRecipeSyncPayload } from '@/src/features/menu/utils/recipeFormUtils';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Plus, LayoutGrid, Star, Activity } from 'lucide-react';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { cn } from '@/lib/utils';
import { LoadingState } from '@/components/ui/loading';

export default function CategoryItemsPage() {
  const params = useParams();
  const router = useRouter();
  const categoryId = params.categoryId as string;

  const { shop, isLoading: isShopLoading } = useShop();
  const { syncMenuItemRecipes, isSyncingMenuItemRecipes } = useInventoryRecipeSync();
  const { categories } = useCategories();
  const {
    items,
    isLoading,
    createItem,
    updateItem,
    deleteItem,
    isCreating,
    isUpdating,
    isDeleting,
  } = useMenuItems(categoryId);

  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);

  const category = categories.find((cat) => cat.id === categoryId);

  // Logic remains the same (onSubmit/Delete/etc)
  const handleFormSubmit = (data: MenuItemFormData) => {
    if (selectedItem) {
      updateItem({ id: selectedItem.id, data }, {
        onSuccess: () => {
          const payload = buildMenuItemRecipeSyncPayload(selectedItem.id, data);
          const shouldSync = payload.recipes.length > 0 || selectedItem.inventoryTrackingMode === 'recipe';
          if (!shouldSync) { setFormDialogOpen(false); setSelectedItem(null); return; }
          syncMenuItemRecipes(payload).then(() => { setFormDialogOpen(false); setSelectedItem(null); });
        },
      });
    } else {
      createItem(data, {
        onSuccess: (createdItem) => {
          const payload = buildMenuItemRecipeSyncPayload(createdItem.id, data);
          if (payload.recipes.length === 0) { setFormDialogOpen(false); return; }
          syncMenuItemRecipes(payload).then(() => setFormDialogOpen(false));
        },
      });
    }
  };

  const handleEditItem = (item: MenuItem) => {
    setSelectedItem(item);
    setFormDialogOpen(true);
  };

  const handleDeleteItem = (item: MenuItem) => {
    setSelectedItem(item);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (!selectedItem) return;
    deleteItem(selectedItem.id, {
      onSuccess: () => {
        setDeleteDialogOpen(false);
        setSelectedItem(null);
      },
    });
  };

  if (isShopLoading || !shop) {
    return (
      <LoadingState
        className="h-[calc(100vh-8rem)]"
        label="Loading menu..."
      />
    );
  }

  const categoryHidden = category?.isActive === false;
  const activeCount = categoryHidden ? 0 : items.filter((i) => i.isActive).length;
  const badgedCount = items.filter((i) => i.isFeatured || i.isBestseller || i.isNew).length;

  return (
    <div className="min-h-screen bg-background/50">
      <div className="max-w-screen-2xl mx-auto px-4 sm:px-8 py-4 sm:py-8 space-y-6">

        {/* Back Navigation */}
        <button
          onClick={() => router.push('/dashboard/menu')}
          className="group flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-muted-foreground hover:text-primary transition-all"
        >
          <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" />
          Back to Categories
        </button>

        {/* Responsive Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <div className="w-2 h-8 rounded-full bg-primary" />
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground uppercase">
                {category?.name || 'Category'}
              </h1>
            </div>
            <p className="text-xs sm:text-sm font-medium text-muted-foreground/80 ml-5">
              Managing <span className="text-foreground font-bold">{items.length}</span> menu items
            </p>
          </div>

          <Button
            onClick={() => { setSelectedItem(null); setFormDialogOpen(true); }}
            className="w-full sm:w-auto bg-primary text-primary-foreground shadow-lg shadow-primary/20 hover:shadow-primary/30 gap-2 font-black uppercase text-[11px] tracking-widest h-12 px-8 rounded-2xl transition-all active:scale-95"
          >
            <Plus className="w-4 h-4" strokeWidth={3} />
            Add New Item
          </Button>
        </div>

        {/* Adaptive Stat Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <StatCard
            icon={<LayoutGrid className="w-4 h-4 text-primary" />}
            label="Total Items"
            value={items.length}
          />
          <StatCard
            icon={<Activity className="w-4 h-4 text-primary" />}
            label="Live on Menu"
            value={activeCount}
          />
          <StatCard
            icon={<Star className="w-4 h-4 text-amber-500" />}
            label="Featured"
            value={badgedCount}
          />
        </div>

        {/* Main Content Grid */}
        <div className="pt-2">
          {categoryHidden && (
            <p className="mb-4 text-sm text-muted-foreground">This category is hidden from customers. Show the category to publish its enabled items.</p>
          )}
          <ItemGrid
            items={items}
            isLoading={isLoading}
            categoryHidden={categoryHidden}
            isUpdating={isUpdating || isDeleting}
            onChangeVisibility={(item) => updateItem({ id: item.id, data: { isActive: !item.isActive }, visibilityOnly: true })}
            onEdit={handleEditItem}
            onDelete={handleDeleteItem}
          />
        </div>
      </div>

      {/* Dialogs kept as per original logic */}
      <ItemFormDialog
        open={formDialogOpen}
        onOpenChange={setFormDialogOpen}
        categoryId={categoryId}
        categories={categories}
        item={selectedItem}
        onSubmit={handleFormSubmit}
        isSubmitting={isCreating || isUpdating || isSyncingMenuItemRecipes}
      />

      <DeleteItemDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        item={selectedItem}
        onConfirm={handleDeleteConfirm}
        isDeleting={isDeleting}
      />
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: ReactNode; label: string; value: number }) {
  return (
    <div className="bg-card border border-border/50 rounded-2xl p-4 flex items-center gap-4 transition-all hover:border-primary/20 hover:shadow-md group">
      <div className={cn(
        "w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors",
        "bg-muted group-hover:bg-primary/5"
      )}>
        {icon}
      </div>
      <div>
        <p className="text-[10px] font-black text-muted-foreground/60 uppercase tracking-[0.15em]">{label}</p>
        <p className="text-2xl font-black text-foreground tabular-nums leading-none mt-1">{value}</p>
      </div>
    </div>
  );
}
