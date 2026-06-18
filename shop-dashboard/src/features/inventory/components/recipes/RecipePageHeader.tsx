// src/features/inventory/components/recipes/RecipePageHeader.tsx

import Link from 'next/link';
import { ArrowLeft, List, UtensilsCrossed } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { LoadingInline } from '@/components/ui/loading';
import { RecipeStepIndicator } from './RecipeStepIndicator';

interface RecipePageHeaderProps {
  selectedRecipeExists: boolean;
  isPageBusy: boolean;
  currentStep: number;
  canProceedToStep2: boolean;
  canProceedToStep3: boolean;
  onStepClick: (step: number) => void;
  onViewAllRecipes: () => void;
}

export function RecipePageHeader({
  selectedRecipeExists,
  isPageBusy,
  currentStep,
  canProceedToStep2,
  canProceedToStep3,
  onStepClick,
  onViewAllRecipes,
}: RecipePageHeaderProps) {
  return (
    <header className="rounded-xl border border-border bg-card shadow-sm">
      <div className="space-y-3 p-5">
        {/* Top row: breadcrumb + all-recipes shortcut */}
        <div className="flex items-center justify-between">
          <Link
            href="/dashboard/inventory"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Inventory
          </Link>
          <Button
            variant="ghost"
            size="sm"
            onClick={onViewAllRecipes}
            className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-primary"
          >
            <List className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">All Recipes</span>
            <span className="sm:hidden">Recipes</span>
          </Button>
        </div>

        {/* Title + busy indicator */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <UtensilsCrossed className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-bold tracking-tight text-foreground">Recipe Builder</h1>
            {selectedRecipeExists && (
              <Badge variant="secondary" className="text-[10px]">
                Editing existing
              </Badge>
            )}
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

        {/* Step indicator */}
        <RecipeStepIndicator
          currentStep={currentStep}
          canProceedToStep2={canProceedToStep2}
          canProceedToStep3={canProceedToStep3}
          onStepClick={onStepClick}
        />
      </div>
    </header>
  );
}
