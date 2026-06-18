'use client';

import { ElementType, useState } from 'react';
import { useCategories } from '@/src/features/menu/hooks/useCategories';
import { CategoryGrid } from '@/src/features/menu/components/category/CategoryGrid';
import { CategoryFormDialog } from '@/src/features/menu/components/category/CategoryFormDialog';
import { DeleteCategoryDialog } from '@/src/features/menu/components/category/DeleteCategoryDialog';
import { Category } from '@/src/features/menu/types';
import { Button } from '@/components/ui/button';
import { Plus, FolderKanban, Package, Activity, UtensilsCrossed, RefreshCw } from 'lucide-react';
import { RecycleBinSection } from './RecycleBinSection';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { cn } from '@/lib/utils';
import { LoadingState } from '@/components/ui/loading';

export default function MenuPage() {
  const { shop, isLoading: isShopLoading } = useShop();
  const {
    categories,
    isLoading,
    error,
    createCategory,
    updateCategory,
    deleteCategory,
    uploadImage,
    isCreating,
    isUpdating,
    isDeleting,
    isUploadingImage,
  } = useCategories();

  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);

  if (isShopLoading || !shop) {
    return (
      <LoadingState
        className="h-[calc(100vh-12rem)]"
        label="Loading menu..."
        description="Syncing catalog."
      />
    );
  }

  const totalItems = categories.reduce((sum, cat) => sum + (cat.itemCount || 0), 0);
  const activeCategories = categories.filter((cat) => cat.isActive).length;

return (
    <div className="space-y-6 sm:space-y-8 pb-20">
      
      {/* HEADER SECTION */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 sm:gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-primary animate-pulse" />
            <p className="text-xs font-black uppercase tracking-wider text-primary">Menu Structure</p>
          </div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold sm:font-black tracking-tight text-foreground uppercase">
            Menu Management
          </h1>
          <p className="text-sm font-medium text-muted-foreground max-w-md leading-relaxed">
            Organize your kitchen offerings into logical categories.
          </p>
        </div>

        <Button 
          onClick={() => { setSelectedCategory(null); setFormDialogOpen(true); }} 
          className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg font-bold uppercase text-xs tracking-wider h-11 px-6 rounded-xl w-full sm:w-auto"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Category
        </Button>
      </header>

      {/* STATS OVERVIEW */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <MenuStatCard 
          label="Menu Groups" 
          value={categories.length} 
          icon={FolderKanban} 
          accent="primary"
        />
        <MenuStatCard 
          label="Live Items" 
          value={totalItems} 
          icon={Package} 
          accent="emerald"
        />
        <MenuStatCard 
          label="Active Groups" 
          value={activeCategories} 
          icon={Activity} 
          accent="amber"
        />
      </div>

      {/* ERROR STATE */}
      {error && (
        <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive flex items-center justify-between">
          <span>Failed to load categories: {error instanceof Error ? error.message : 'Unknown error'}</span>
          <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
            <RefreshCw className="h-3 w-3 mr-1" /> Retry
          </Button>
        </div>
      )}

      {/* MAIN GRID */}
      <section className="pt-4">
        <div className="flex items-center gap-2 mb-6 ml-1">
          <div className="h-4 w-1 bg-primary rounded-full" />
          <h2 className="text-xs font-black uppercase tracking-widest text-muted-foreground">Category Hierarchy</h2>
        </div>

        <CategoryGrid
          categories={categories}
          isLoading={!!isLoading}
          onEdit={(cat) => { setSelectedCategory(cat); setFormDialogOpen(true); }}
          onDelete={(cat) => { setSelectedCategory(cat); setDeleteDialogOpen(true); }}
        />

        {categories.length === 0 && !isLoading && (
          <div className="flex flex-col items-center justify-center py-24 border-2 border-dashed border-border rounded-4xl bg-muted/20">
            <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-4">
              <UtensilsCrossed className="h-8 w-8 text-muted-foreground/40" />
            </div>
            <p className="font-bold text-foreground text-lg">Your menu is empty</p>
            <p className="text-sm text-muted-foreground max-w-70 text-center mt-1">
              Create your first category (like &quot;Main Course&quot; or &quot;Drinks&quot;) to start building your menu.
            </p>
            <Button 
               variant="outline" 
               className="mt-6 rounded-xl border-primary/20 hover:bg-primary/5 text-primary font-bold"
               onClick={() => setFormDialogOpen(true)}
            >
              Start Building
            </Button>
          </div>
        )}
      </section>

      {/* RECYCLE BIN */}
      <RecycleBinSection />

      {/* DIALOGS */}
      <CategoryFormDialog
        open={formDialogOpen}
        onOpenChange={setFormDialogOpen}
        category={selectedCategory}
        onSubmit={(data) => {
          if (selectedCategory) {
            updateCategory(
              { id: selectedCategory.id, data },
              { onSuccess: () => { setFormDialogOpen(false); setSelectedCategory(null); } }
            );
          } else {
            createCategory(data, {
              onSuccess: () => { setFormDialogOpen(false); setSelectedCategory(null); }
            });
          }
        }}
        onUploadImage={uploadImage}
        isSubmitting={isCreating || isUpdating}
        isUploadingImage={isUploadingImage}
      />

      <DeleteCategoryDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        category={selectedCategory}
        onConfirm={() => {
          if (selectedCategory) {
            deleteCategory(selectedCategory.id, {
              onSuccess: () => { setDeleteDialogOpen(false); setSelectedCategory(null); }
            });
          }
        }}
        isDeleting={isDeleting}
      />
    </div>
  );
}

// Internal Styled Component for Stats
function MenuStatCard({ label, value, icon: Icon, accent }: { label: string, value: number, icon: ElementType, accent: 'primary' | 'emerald' | 'amber' }) {
  const themes = {
    primary: "text-primary bg-primary/10 border-primary/20",
    emerald: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20",
    amber: "text-amber-500 bg-amber-500/10 border-amber-500/20",
  };

  return (
    <div className="group bg-card border border-border/50 rounded-2xl p-6 transition-all hover:border-primary/30 hover:shadow-xl hover:shadow-primary/5">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em]">{label}</p>
          <p className={cn("text-3xl font-black tabular-nums tracking-tighter transition-colors", themes[accent].split(' ')[0])}>
            {value}
          </p>
        </div>
        <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center border transition-all group-hover:scale-110 group-hover:-rotate-3 duration-300", themes[accent])}>
          <Icon className="w-7 h-7" />
        </div>
      </div>
    </div>
  );
}
