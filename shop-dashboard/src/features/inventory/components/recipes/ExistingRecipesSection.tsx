// src/features/inventory/components/recipes/ExistingRecipesSection.tsx

import { ClipboardList, Pencil } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export interface RecipeWithMenuName {
  id: string;
  menuItemId: string;
  menuItemName: string;
  /** UUID of the variant, or undefined/null for the base (all-sizes) recipe */
  variantId?: string | null;
  /** Human-readable size label, e.g. "Large". Undefined for base recipes. */
  variantSizeName?: string | null;
  ingredients: { inventoryItemId: string; quantity: number }[];
}

interface ExistingRecipesSectionProps {
  recipes: RecipeWithMenuName[];
  /** variantId is the UUID (or undefined for base recipe) */
  onLoadRecipe: (menuItemId: string, variantId?: string) => void;
}

export function ExistingRecipesSection({
  recipes,
  onLoadRecipe,
}: ExistingRecipesSectionProps) {
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border bg-muted/20 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold text-foreground">Existing Recipes</h3>
        </div>
        <span className="rounded-md bg-muted/60 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
          {recipes.length} total
        </span>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-xs font-semibold">Item</TableHead>
              <TableHead className="text-xs font-semibold">Size / Scope</TableHead>
              <TableHead className="hidden text-xs font-semibold md:table-cell">
                Ingredients
              </TableHead>
              <TableHead className="text-right text-xs font-semibold">Action</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {recipes.map((recipe) => {
              const isBase = !recipe.variantId;
              return (
                <TableRow key={recipe.id} className="group">
                  <TableCell className="py-3 font-medium">{recipe.menuItemName}</TableCell>

                  <TableCell className="py-3">
                    {isBase ? (
                      <Badge variant="secondary" className="text-[10px] font-normal">
                        All Sizes
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] font-normal">
                        {recipe.variantSizeName ?? 'Variant'}
                      </Badge>
                    )}
                  </TableCell>

                  <TableCell className="hidden py-3 text-muted-foreground md:table-cell">
                    <span className="text-sm">{recipe.ingredients.length}</span>
                    <span className="ml-1 text-xs text-muted-foreground">items</span>
                  </TableCell>

                  <TableCell className="py-3 text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 gap-1.5 text-xs opacity-60 transition-opacity group-hover:opacity-100"
                      onClick={() =>
                        onLoadRecipe(
                          recipe.menuItemId,
                          recipe.variantId ?? undefined
                        )
                      }
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}

            {recipes.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="py-12 text-center text-sm text-muted-foreground"
                >
                  No recipes yet. Create your first one above.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}