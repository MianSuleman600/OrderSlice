// src/features/inventory/components/recipes/RecipePageHeader.tsx

import Link from 'next/link';
import { ArrowLeft, UtensilsCrossed } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { LoadingInline } from '@/components/ui/loading';

interface RecipePageHeaderProps {
  selectedRecipeExists: boolean;
  isPageBusy: boolean;
}

export function RecipePageHeader({ selectedRecipeExists, isPageBusy }: RecipePageHeaderProps) {
  return (
    <header className="rounded-xl border border-border bg-card shadow-sm">
      <div className="flex flex-col gap-3 p-5 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <Link
            href="/dashboard/inventory"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Inventory
          </Link>

          <div className="flex items-center gap-2.5">
            <UtensilsCrossed className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              Recipe Builder
            </h1>
            {selectedRecipeExists && (
              <Badge variant="secondary" className="text-[10px]">
                Editing existing
              </Badge>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            Select a menu item, add ingredients, and save. Each size can have its own recipe.
          </p>
        </div>

        {isPageBusy && (
          <LoadingInline
            size="xs"
            label="Refreshing..."
            className="text-xs text-muted-foreground"
            textClassName="text-xs text-muted-foreground"
          />
        )}
      </div>
    </header>
  );
}