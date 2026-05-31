// src/features/inventory/components/recipes/RecipeSaveSection.tsx

import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ButtonLoadingContent } from '@/components/ui/loading';

interface RecipeSaveSectionProps {
  selectedRecipeExists: boolean;
  isSavingRecipe: boolean;
  canSave: boolean;
  selectedMenuItemId: string;
  onSave: () => void;
}

export function RecipeSaveSection({
  selectedRecipeExists,
  isSavingRecipe,
  canSave,
  selectedMenuItemId,
  onSave,
}: RecipeSaveSectionProps) {
  return (
    <section className="rounded-xl border border-border bg-card shadow-sm">
      <div className="border-b border-border px-5 py-3.5">
        <h2 className="text-sm font-semibold text-foreground">
          {selectedRecipeExists ? 'Update Recipe' : 'Save Recipe'}
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {selectedRecipeExists
            ? 'This will update the existing recipe for this item.'
            : 'This will create a new recipe for this item.'}
        </p>
      </div>

      <div className="p-5">
        <Button
          size="lg"
          onClick={onSave}
          disabled={isSavingRecipe || !canSave}
          className="w-full gap-2 sm:w-auto"
        >
          {isSavingRecipe ? (
            <ButtonLoadingContent label="Saving..." />
          ) : (
            <>
              <Save className="h-4 w-4" />
              {selectedRecipeExists ? 'Update Recipe' : 'Save Recipe'}
            </>
          )}
        </Button>

        {!canSave && selectedMenuItemId && (
          <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
            Each ingredient needs an item selected and a quantity greater than 0.
          </p>
        )}
        {!selectedMenuItemId && (
          <p className="mt-2 text-xs text-muted-foreground">Select a menu item first.</p>
        )}
      </div>
    </section>
  );
}