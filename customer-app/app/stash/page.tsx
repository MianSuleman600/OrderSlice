'use client';

import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bookmark, Star, Clock, Search, Trash2, ArrowUpDown,
  ChevronDown, AlertTriangle, X, SlidersHorizontal,
} from 'lucide-react';
import Link from 'next/link';
import { shopApi } from '@/features/shops/api/shopApi';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import CustomerFooter from '@/src/layouts/CustomerFooter';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';
import RequireAuth from '@/src/components/RequireAuth';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';
import { useDebounce } from 'use-debounce';

type SavedShopView = {
  id: string;
  shopId: string;
  slug: string;
  name: string;
  cuisine: string;
  image: string;
  minPrice: number;
  rating: number;
  prepTime: number;
  isAcceptingOrders: boolean;
};

type SortOption = { value: string; label: string };

const SORT_OPTIONS: SortOption[] = [
  { value: 'recent', label: 'Recently Saved' },
  { value: 'rating', label: 'Highest Rated' },
  { value: 'prepTime', label: 'Fastest Prep' },
  { value: 'name', label: 'Name (A-Z)' },
];

// ─── Sort Dropdown ────────────────────────────────────────────────────────────

function SortDropdown({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = SORT_OPTIONS.find((o) => o.value === value);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 items-center gap-2 rounded-full border border-border/60 bg-background px-4 text-[13px] font-medium text-foreground transition hover:border-primary/40 hover:bg-muted/50 whitespace-nowrap"
      >
        <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="hidden sm:inline">{current?.label}</span>
        <span className="sm:hidden">Sort</span>
        <ChevronDown className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full z-50 mt-1.5 w-52 overflow-hidden rounded-xl border border-border/60 bg-card shadow-xl shadow-black/10"
          >
            {SORT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => { onChange(opt.value); setOpen(false); }}
                className={cn(
                  'flex w-full items-center gap-2 px-4 py-2.5 text-[13px] font-medium transition hover:bg-muted',
                  value === opt.value ? 'text-primary bg-primary/5' : 'text-foreground',
                )}
              >
                {opt.label}
                {value === opt.value && (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />
                )}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Remove Confirmation Dialog ───────────────────────────────────────────────

function RemoveDialog({
  shop,
  open,
  onOpenChange,
  onConfirm,
  isPending,
}: {
  shop: SavedShopView | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onConfirm: () => void;
  isPending: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[340px] rounded-2xl">
        <DialogHeader>
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
            <AlertTriangle className="h-6 w-6 text-destructive" />
          </div>
          <DialogTitle className="text-center text-[17px]">Remove from Stash?</DialogTitle>
          <DialogDescription className="text-center text-[13px]">
            {shop?.name} will be removed from your saved list. You can always save it again later.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="flex-1 rounded-full h-10 text-[13px] font-semibold"
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isPending}
            className="flex-1 rounded-full h-10 text-[13px] font-semibold"
          >
            {isPending ? 'Removing…' : 'Remove'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Shop Card ────────────────────────────────────────────────────────────────

function ShopCard({
  shop,
  onRemoveClick,
}: {
  shop: SavedShopView;
  onRemoveClick: () => void;
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
      className="group relative overflow-hidden rounded-2xl bg-card border border-border/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all duration-200 hover:shadow-[0_8px_24px_rgba(15,23,42,0.10)] hover:-translate-y-0.5 hover:border-primary/20"
    >
      <Link href={`/shop/${shop.slug}`} className="block">
        <div className="relative h-44 w-full overflow-hidden bg-muted/30">
          {shop.image ? (
            <img
              src={shop.image}
              alt={shop.name}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div
              className="absolute inset-0"
              style={{
                background: `radial-gradient(circle at 30% 50%, hsl(15 90% 64% / 0.35), transparent 55%),
                             radial-gradient(circle at 80% 20%, hsl(45 90% 65% / 0.25), transparent 45%),
                             linear-gradient(135deg, hsl(15 90% 96%), hsl(35 80% 92%))`,
              }}
            />
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />

          {/* Remove button — larger touch target */}
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onRemoveClick(); }}
            className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-sm transition-all hover:bg-destructive/90 active:scale-90"
            aria-label={`Remove ${shop.name} from Stash`}
          >
            <Trash2 className="h-4 w-4" />
          </button>

          {/* Badges */}
          <div className="absolute bottom-3 left-3 flex items-center gap-2">
            <span className="flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              {shop.rating > 0 ? shop.rating.toFixed(1) : 'New'}
            </span>
            <span className="flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
              <Clock className="h-3 w-3" />
              {shop.prepTime} min
            </span>
          </div>

          {/* Closed badge */}
          {!shop.isAcceptingOrders && (
            <div className="absolute left-3 top-3 rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
              Closed
            </div>
          )}
        </div>
      </Link>

      <div className="p-4">
        <Link href={`/shop/${shop.slug}`}>
          <h3 className="line-clamp-1 text-[15px] font-bold text-foreground group-hover:text-primary transition-colors">
            {shop.name}
          </h3>
          <p className="mt-0.5 text-[12px] text-muted-foreground">{shop.cuisine}</p>
        </Link>
        <div className="mt-3 flex items-center justify-between">
          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[12px] font-bold text-primary">
            {shop.minPrice > 0 ? `Min. Rs. ${shop.minPrice.toLocaleString()}` : 'No minimum'}
          </span>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function CardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl bg-card border border-border/30">
      <div className="h-44 animate-pulse bg-muted/60" />
      <div className="p-4 space-y-3">
        <div className="h-4 w-3/4 animate-pulse rounded bg-muted/60" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-muted/60" />
        <div className="flex justify-between items-center">
          <div className="h-6 w-24 animate-pulse rounded-full bg-muted/60" />
          <div className="h-3 w-16 animate-pulse rounded bg-muted/60" />
        </div>
      </div>
    </div>
  );
}

// ─── Stash Content ────────────────────────────────────────────────────────────

function StashContent() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebounce(search, 300);
  const [sortBy, setSortBy] = useState('recent');
  const [removeTarget, setRemoveTarget] = useState<SavedShopView | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const { data: savedShops = [], isLoading } = useQuery({
    queryKey: ['saved-shops'],
    queryFn: () => shopApi.getSavedShops(),
  });

  const removeMutation = useMutation({
    mutationFn: (shopId: string) => shopApi.unsaveShop(shopId),
    onMutate: async (shopId) => {
      await queryClient.cancelQueries({ queryKey: ['saved-shops'] });
      const prev = queryClient.getQueryData<typeof savedShops>(['saved-shops']);
      queryClient.setQueryData(['saved-shops'], (old: typeof savedShops) =>
        old.filter((s: any) => s.shopId !== shopId),
      );
      return { prev };
    },
    onError: (_err, _shopId, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['saved-shops'], ctx.prev);
      toast.error('Failed to remove shop');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['saved-shops'] });
      queryClient.invalidateQueries({ queryKey: ['shop-saved'] });
    },
  });

  const items = useMemo<SavedShopView[]>(() => {
    return savedShops.map((s: any) => ({
      id: s.id,
      shopId: s.shopId,
      slug: s.shop.slug || s.shopId,
      name: s.shop.name,
      cuisine: s.shop.cuisineType || 'Restaurant',
      image: s.shop.bannerUrl || 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&q=80',
      minPrice: s.shop.minOrderAmount || 0,
      rating: s.shop.avgRating || 0,
      prepTime: s.shop.avgPrepTimeMins || 25,
      isAcceptingOrders: s.shop.isAcceptingOrders,
    }));
  }, [savedShops]);

  const filtered = useMemo(() => {
    let result = items;

    if (debouncedSearch.trim()) {
      const q = debouncedSearch.trim().toLowerCase();
      result = result.filter(
        (i) => i.name.toLowerCase().includes(q) || i.cuisine.toLowerCase().includes(q),
      );
    }

    const sorted = [...result];
    switch (sortBy) {
      case 'rating':
        sorted.sort((a, b) => b.rating - a.rating);
        break;
      case 'prepTime':
        sorted.sort((a, b) => a.prepTime - b.prepTime);
        break;
      case 'name':
        sorted.sort((a, b) => a.name.localeCompare(b.name));
        break;
      default:
        break;
    }
    return sorted;
  }, [items, debouncedSearch, sortBy]);

  const handleRemoveClick = useCallback((shop: SavedShopView) => {
    setRemoveTarget(shop);
    setDialogOpen(true);
  }, []);

  const handleConfirmRemove = useCallback(() => {
    if (removeTarget) {
      removeMutation.mutate(removeTarget.shopId);
      setDialogOpen(false);
      setRemoveTarget(null);
    }
  }, [removeTarget, removeMutation]);

  const isEmpty = !isLoading && items.length === 0;
  const hasResults = filtered.length > 0;

  return (
    <main className="pb-24 md:pb-16">
      {/* Header */}
      <section className="relative border-b border-border/60 bg-gradient-to-br from-primary/[0.07] via-primary/[0.03] to-transparent pb-5 pt-6">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
            >
              <div className="mb-1.5 flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                  <Bookmark className="h-4 w-4 fill-primary text-primary" />
                </div>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                  {items.length} saved
                </span>
              </div>
              <h1 className="text-[28px] font-black tracking-tight text-foreground md:text-[34px]">
                Your Stash
              </h1>
              <p className="mt-0.5 text-[13px] text-muted-foreground md:text-[14px]">
                Your saved favourites, all in one place
              </p>
            </motion.div>

            {/* Search + Sort row */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.08 }}
              className="flex items-center gap-2.5 w-full md:w-auto"
            >
              <div className="relative flex-1 min-w-0 md:w-[280px] md:max-w-none">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  ref={searchRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search stash..."
                  className="h-10 w-full rounded-full border border-border/60 bg-background pl-10 pr-9 text-[13px] text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 placeholder:text-muted-foreground/60"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => { setSearch(''); searchRef.current?.focus(); }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:text-foreground transition-colors"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {!isEmpty && (
                <SortDropdown value={sortBy} onChange={setSortBy} />
              )}
            </motion.div>
          </div>
        </div>
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/5 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-8 -left-8 h-32 w-32 rounded-full bg-primary/5 blur-2xl" />
      </section>

      {/* Content */}
      <section className="mx-auto max-w-7xl px-4 py-8 md:px-6">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : hasResults ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <AnimatePresence mode="popLayout">
              {filtered.map((shop) => (
                <ShopCard
                  key={shop.id}
                  shop={shop}
                  onRemoveClick={() => handleRemoveClick(shop)}
                />
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center py-20 text-center"
          >
            <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-muted/60">
              {isEmpty ? (
                <Bookmark className="h-9 w-9 text-muted-foreground/40" />
              ) : (
                <Search className="h-9 w-9 text-muted-foreground/40" />
              )}
            </div>
            <h3 className="mb-2 text-[18px] font-bold text-foreground">
              {isEmpty ? "Nothing stashed yet" : "No results found"}
            </h3>
            <p className="mb-6 max-w-xs text-[13px] text-muted-foreground leading-relaxed">
              {search
                ? `No results for "${search}". Try a different search term.`
                : 'Browse restaurants and tap the heart icon to save your favourites here.'}
            </p>
            <Link
              href="/"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-[13px] font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
            >
              Explore Restaurants
            </Link>
          </motion.div>
        )}
      </section>

      {/* Remove confirmation dialog */}
      <RemoveDialog
        shop={removeTarget}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onConfirm={handleConfirmRemove}
        isPending={removeMutation.isPending}
      />
    </main>
  );
}

export default function StashPage() {
  return (
    <div className="min-h-screen bg-background">
      <CustomerNavbar />
      <RequireAuth
        gateIcon={Bookmark}
        gateHeading="Sign in to view your Stash"
        gateBody="Save your favourite restaurants and dishes for quick access."
      >
        <StashContent />
      </RequireAuth>
      <CustomerFooter />
      <MobileBottomNav />
    </div>
  );
}
