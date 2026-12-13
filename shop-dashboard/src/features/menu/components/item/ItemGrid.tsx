'use client';

import { ShoppingBag } from 'lucide-react';
import { LoadingState } from '@/components/ui/loading';
import { MenuItem } from '@/src/features/menu/types';
import { ItemCard } from './ItemCard';

interface ItemGridProps {
  items: MenuItem[];
  isLoading: boolean;
  categoryHidden: boolean;
  isUpdating: boolean;
  onChangeVisibility: (item: MenuItem) => void;
  onEdit: (item: MenuItem) => void;
  onDelete: (item: MenuItem) => void;
}

export function ItemGrid({ items, isLoading, categoryHidden, isUpdating, onChangeVisibility, onEdit, onDelete }: ItemGridProps) {
  if (isLoading) {
    return (
      <LoadingState
        className="py-32"
        size="md"
        label="Loading menu items..."
      />
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-center">
        <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-muted">
          <ShoppingBag className="h-9 w-9 text-muted-foreground/50" />
        </div>
        <h3 className="mb-2 text-lg font-bold text-foreground">No items yet</h3>
        <p className="max-w-xs text-sm text-muted-foreground">
          Add your first item to this category to get started.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3">
      {items.map((item) => (
        <ItemCard
          key={item.id}
          item={item}
          categoryHidden={categoryHidden}
          isUpdating={isUpdating}
          onChangeVisibility={onChangeVisibility}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
