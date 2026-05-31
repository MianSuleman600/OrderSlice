'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Bookmark, Star, Clock, Search, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { shopApi } from '@/features/shops/api/shopApi';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import CustomerFooter from '@/src/layouts/CustomerFooter';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';
import RequireAuth from '@/src/components/RequireAuth';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';

type SavedShopView = {
  id: string;
  shopId: string;
  name: string;
  cuisine: string;
  image: string;
  minPrice: number;
  rating: number;
  prepTime: number;
};

function ShopCard({
  shop,
  onRemove,
  isRemoving,
}: {
  shop: SavedShopView;
  onRemove: () => void;
  isRemoving: boolean;
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="group relative overflow-hidden rounded-2xl bg-card shadow-[0_4px_24px_rgba(15,23,42,0.08)] ring-1 ring-border/40 transition-all hover:shadow-[0_8px_32px_rgba(15,23,42,0.14)] hover:-translate-y-1"
    >
      <Link href={`/shop/${shop.shopId}`}>
        <div className="relative h-44 w-full overflow-hidden">
          <img
            src={shop.image}
            alt={shop.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />

          <button
            type="button"
            onClick={(e) => { e.preventDefault(); onRemove(); }}
            disabled={isRemoving}
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-sm transition hover:bg-destructive disabled:opacity-50"
            aria-label={`Remove ${shop.name} from Stash`}
          >
            <Trash2 className="h-4 w-4" />
          </button>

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
        </div>
      </Link>

      <div className="p-4">
        <Link href={`/shop/${shop.shopId}`}>
          <h3 className="line-clamp-1 text-[14px] font-bold text-foreground">{shop.name}</h3>
          <p className="text-[12px] text-muted-foreground">{shop.cuisine}</p>
        </Link>
        <div className="mt-3 flex items-center justify-between">
          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[12px] font-bold text-primary">
            Min. Rs. {shop.minPrice.toLocaleString()}
          </span>
        </div>
      </div>
    </motion.div>
  );
}

function StashContent() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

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
      toast.error('Failed to remove');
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
      name: s.shop.name,
      cuisine: s.shop.cuisineType || 'Restaurant',
      image: s.shop.coverImage || 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&q=80',
      minPrice: s.shop.minOrderAmount || 0,
      rating: s.shop.avgRating || 0,
      prepTime: s.shop.avgPrepTimeMins || 25,
    }));
  }, [savedShops]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.name.toLowerCase().includes(q) || i.cuisine.toLowerCase().includes(q),
    );
  }, [items, search]);

  function handleRemove(shopId: string) {
    removeMutation.mutate(shopId);
  }

  const isEmpty = !isLoading && items.length === 0;

  return (
    <main className="pb-24 md:pb-16">
      <section className="relative overflow-hidden bg-gradient-to-br from-[#fff8f6] via-[#fff1ed] to-[#ffe9e4] pb-8 pt-10">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
              <div className="mb-2 flex items-center gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                  <Bookmark className="h-5 w-5 fill-primary text-primary" />
                </div>
                <span className="rounded-full bg-primary/10 px-3 py-1 text-[12px] font-bold text-primary">
                  {items.length} saved
                </span>
              </div>
              <h1 className="text-[34px] font-black tracking-tight text-foreground md:text-[42px]">Your Stash</h1>
              <p className="mt-1 text-[15px] text-muted-foreground">Your saved favourites, all in one place</p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1 }}
              className="relative w-full md:max-w-xs"
            >
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search stash..."
                className="h-11 w-full rounded-full border border-border/60 bg-white pl-11 pr-4 text-[13px] text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 placeholder:text-muted-foreground/60"
              />
            </motion.div>
          </div>
        </div>
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/5 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-8 -left-8 h-32 w-32 rounded-full bg-primary/5 blur-2xl" />
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8 md:px-6">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-72 animate-pulse rounded-2xl bg-card" />
            ))}
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((shop) => (
              <ShopCard
                key={shop.id}
                shop={shop}
                onRemove={() => handleRemove(shop.shopId)}
                isRemoving={removeMutation.isPending}
              />
            ))}
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center py-20 text-center"
          >
            <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-muted">
              <Bookmark className="h-9 w-9 text-muted-foreground/50" />
            </div>
            <h3 className="mb-2 text-[20px] font-bold text-foreground">
              {isEmpty ? "Nothing stashed yet" : "No results found"}
            </h3>
            <p className="mb-6 max-w-xs text-[14px] text-muted-foreground">
              {search
                ? `No results for "${search}". Try a different search.`
                : 'Browse restaurants and tap the bookmark icon to save your favourites here.'}
            </p>
            <Link
              href="/"
              className="inline-flex h-11 items-center gap-2 rounded-full border-2 border-primary px-6 text-[13px] font-semibold text-primary transition hover:bg-primary hover:text-white"
            >
              Explore Restaurants
            </Link>
          </motion.div>
        )}
      </section>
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
