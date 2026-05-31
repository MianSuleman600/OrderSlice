// src/features/menu/components/category/CategoryGrid.tsx
/**
 * PURPOSE: Display a responsive grid of category cards
 * USED BY: app/dashboard/menu/page.tsx
 * FEATURES: Loading state, empty state, responsive grid layout
 */

'use client';

import { Category } from '@/src/features/menu/types';
import { CategoryCard } from './CategoryCard';
import { FolderOpen } from 'lucide-react';
import { LoadingState } from '@/components/ui/loading';

interface CategoryGridProps {
  categories: Category[];
  isLoading: boolean;
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
}

export function CategoryGrid({ categories, isLoading, onEdit, onDelete }: CategoryGridProps) {
  // Loading state
  if (isLoading) {
    return (
      <LoadingState
        className="py-20"
        size="md"
        label="Loading categories..."
      />
    );
  }

  // Empty state
  if (categories.length === 0) {
    return (
      <div className="text-center py-20">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-muted mb-4">
          <FolderOpen className="w-10 h-10 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-semibold text-foreground mb-2">No Categories Yet</h3>
        <p className="text-sm text-muted-foreground max-w-sm mx-auto">
          Get started by creating your first category. Categories help organize your menu items
          and make it easier for customers to find what they&apos;re looking for.
        </p>
      </div>
    );
  }

  // Grid display
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {categories.map((category) => (
        <CategoryCard
          key={category.id}
          category={category}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
