'use client';

import { useDeferredValue, useMemo, useRef, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  Beef,
  Coffee,
  Drumstick,
  Pizza,
  Sandwich,
  Search,
  Sparkles,
  UtensilsCrossed,
  MapPin,
  Flame,
  ChevronRight,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { shopApi } from '@/features/shops/api/shopApi';
import ShopCard, { ShopCardSkeleton, type ShopCardData } from '@/src/features/shops/components/ShopCard';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import CustomerFooter from '@/src/layouts/CustomerFooter';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';
import { useLocation } from '@/src/providers/LocationContext';

// ─── Constants ────────────────────────────────────────────────────────────────

type CuisineFilter = { id: string; label: string; icon: typeof Sparkles };

const CUISINE_ICON_MAP: Array<{ match: RegExp; icon: CuisineFilter['icon'] }> = [
  { match: /pizza|italian/i, icon: Pizza },
  { match: /burger|american/i, icon: Beef },
  { match: /bbq|grill|desi|chicken/i, icon: Drumstick },
  { match: /roll|shawarma|wrap|sandwich/i, icon: Sandwich },
  { match: /cafe|coffee|bakery|dessert/i, icon: Coffee },
  { match: /spicy|hot/i, icon: Flame },
];

const staggerList = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07 } },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function normalizeCuisine(value: string | null | undefined) {
  if (!value) return '';
  return value.split(/[,&/]/)[0].trim();
}

function getCuisineIcon(label: string) {
  return CUISINE_ICON_MAP.find(({ match }) => match.test(label))?.icon ?? UtensilsCrossed;
}

function filterShops(shops: ShopCardData[], activeCuisine: string, search: string) {
  const query = search.trim().toLowerCase();
  return shops.filter((shop) => {
    const p = shop.profile;
    if (!p) return false;
    const cuisine = normalizeCuisine(p.cuisineType);
    const matchesCuisine =
      activeCuisine === 'all' || cuisine.toLowerCase() === activeCuisine.toLowerCase();
    const matchesSearch =
      !query ||
      p.shopName.toLowerCase().includes(query) ||
      (p.city ?? '').toLowerCase().includes(query) ||
      (p.cuisineType ?? '').toLowerCase().includes(query) ||
      (p.description ?? '').toLowerCase().includes(query);
    return matchesCuisine && matchesSearch;
  });
}

// ─── Hero Section ─────────────────────────────────────────────────────────────

function HeroSection({ search, setSearch }: { search: string; setSearch: (v: string) => void }) {
  const { location, setShowPrompt } = useLocation();

  return (
    <section className="bg-background pt-12 pb-8 md:pt-20 md:pb-12 px-4 md:px-6">
      <div className="max-w-3xl mx-auto text-center">
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="text-[28px] md:text-[40px] font-bold tracking-tight text-foreground mb-3"
        >
          Your favorite food, delivered.
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
          className="text-[15px] md:text-[16px] text-muted-foreground mb-8"
        >
          Enter your location to find restaurants delivering near you.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="max-w-2xl mx-auto flex flex-col md:flex-row gap-2 bg-card p-1.5 rounded-[18px] border border-border/80 shadow-sm focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10 transition-all"
        >
          <button
            type="button"
            onClick={() => setShowPrompt(true)}
            aria-label="Change delivery location"
            className="relative flex-grow flex items-center gap-3 px-4 py-2 border-b md:border-b-0 md:border-r border-border/40 text-left group min-w-0"
          >
            <MapPin className="h-4 w-4 text-primary shrink-0" />
            <span className="truncate text-[14px] md:text-[15px] font-medium text-foreground group-hover:text-primary transition-colors">
              {location?.area || location?.city || 'Lahore, PK'}
            </span>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0 ml-auto" />
          </button>
          <div className="relative flex-grow flex items-center px-4 py-2">
            <Search className="h-4 w-4 text-muted-foreground mr-3 shrink-0" />
            <input
              className="w-full border-none bg-transparent text-[14px] md:text-[15px] font-medium focus:outline-none focus:ring-0 placeholder:text-muted-foreground/60 text-foreground"
              placeholder="Search restaurants or cuisines..."
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button className="bg-primary text-primary-foreground px-6 py-2.5 rounded-[14px] text-[14px] font-semibold hover:bg-primary/90 transition-colors shrink-0 mt-1 md:mt-0">
            Find Food
          </button>
        </motion.div>
      </div>
    </section>
  );
}

// ─── Category Pills ───────────────────────────────────────────────────────────

function CuisineChips({
  filters,
  active,
  onSelect,
}: {
  filters: CuisineFilter[];
  active: string;
  onSelect: (id: string) => void;
}) {
  return (
    <section className="pt-2 pb-8 px-4 md:px-6 max-w-5xl mx-auto border-b border-border/30">
      <div className="relative">
        {/* Right-fade gradient — scroll affordance on mobile */}
        <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-background to-transparent z-10 md:hidden" />
        <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide snap-x md:flex-wrap md:justify-center">
          {filters.map((f) => {
            const isActive = active === f.id;
            const Icon = f.icon;
            return (
              <button
                key={f.id}
                onClick={() => onSelect(f.id)}
                aria-pressed={isActive}
                className={`group snap-start flex items-center gap-2 px-5 py-2.5 rounded-full whitespace-nowrap transition-all border outline-none ${
                  isActive
                    ? 'bg-foreground border-foreground text-background shadow-md'
                    : 'bg-card border-border/60 text-muted-foreground hover:border-border hover:bg-muted/80 hover:text-foreground'
                }`}
              >
                <Icon
                  className={`h-4 w-4 transition-colors ${isActive ? 'text-background' : 'text-muted-foreground group-hover:text-foreground'}`}
                  strokeWidth={isActive ? 2.5 : 2}
                />
                <span className="text-[13px] md:text-[14px] font-semibold tracking-tight">
                  {f.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ─── Shop grid section ────────────────────────────────────────────────────────

function ShopsSection({
  title,
  subtitle,
  shops,
  isLoading,
  skeletonCount = 6,
  onSeeAll,
  seeAllLabel = 'View all',
}: {
  title: string;
  subtitle?: string;
  shops: ShopCardData[];
  isLoading: boolean;
  skeletonCount?: number;
  onSeeAll?: () => void;
  seeAllLabel?: string;
}) {
  return (
    <section className="mx-auto max-w-7xl px-4 md:px-10">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h2 className="font-display text-[24px] font-black tracking-tight text-foreground md:text-[32px]">
            {title}
          </h2>
          {subtitle && <p className="mt-1 text-[16px] text-muted-foreground">{subtitle}</p>}
        </div>
        {onSeeAll && (
          <button
            type="button"
            onClick={onSeeAll}
            className="hidden sm:flex items-center gap-1 text-[14px] font-semibold text-primary hover:underline"
          >
            {seeAllLabel}
          </button>
        )}
      </div>

      <motion.div
        variants={staggerList}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
      >
        {isLoading
          ? Array.from({ length: skeletonCount }).map((_, i) => <ShopCardSkeleton key={i} />)
          : shops.map((shop) => <ShopCard key={shop.id} shop={shop} />)}
      </motion.div>

      {/* Mobile view all button */}
      {onSeeAll && (
        <div className="mt-6 text-center sm:hidden">
          <button
            onClick={onSeeAll}
            className="w-full py-3 border border-border/60 rounded-xl text-[14px] font-semibold text-foreground hover:bg-muted/50 transition-colors"
          >
            View all popular places
          </button>
        </div>
      )}

      {!isLoading && shops.length === 0 && (
        <div className="rounded-2xl bg-muted/30 p-10 text-center border border-border/40 mt-4">
          <p className="font-bold text-foreground text-[16px]">No shops found</p>
          <p className="mt-2 text-[14px] text-muted-foreground">Try a different category or search term.</p>
        </div>
      )}
    </section>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function HomePageClient() {
  const [search, setSearch] = useState('');
  const [activeCuisine, setActiveCuisine] = useState('all');
  const deferredSearch = useDeferredValue(search);
  const shopsRef = useRef<HTMLDivElement>(null);

  const { location, isLocationReady, setShowPrompt } = useLocation();
  const deliveryFilter = location?.hasPin ? { lat: location.lat, lng: location.lng }
    : location?.zoneId ? { zoneId: location.zoneId } : {};
  const unassignedAddress = Boolean(location && !location.hasPin && !location.zoneId);
  const shopQuery = useInfiniteQuery({
    queryKey: ['customer-shops-home', deliveryFilter],
    queryFn: ({ pageParam, signal }) => shopApi.listShopsPage({ offset: pageParam, ...deliveryFilter }, signal),
    initialPageParam: 0,
    getNextPageParam: ({ pagination }) => {
      const nextOffset = pagination.offset + pagination.limit;
      return nextOffset < pagination.total ? nextOffset : undefined;
    },
    enabled: isLocationReady && !unassignedAddress,
    staleTime: 1000 * 60 * 2,
  });

  const shops = useMemo<ShopCardData[]>(
    () => unassignedAddress ? [] : shopQuery.data?.pages.flatMap(page => page.shops) ?? [],
    [shopQuery.data, unassignedAddress],
  );

  const cuisineFilters = useMemo<CuisineFilter[]>(() => {
    const labels = Array.from(
      new Set(shops.map((s) => normalizeCuisine(s.profile?.cuisineType)).filter(Boolean)),
    ).slice(0, 6);
    return [
      { id: 'all', label: 'All', icon: Sparkles },
      ...labels.map((label) => ({ id: label.toLowerCase(), label, icon: getCuisineIcon(label) })),
    ];
  }, [shops]);

  const filtered = useMemo(
    () => filterShops(shops, activeCuisine, deferredSearch),
    [shops, activeCuisine, deferredSearch],
  );

  const featured = useMemo(
    () =>
      [...filtered]
        .sort((a, b) => {
          const rd = (b.profile?.totalReviews ?? 0) - (a.profile?.totalReviews ?? 0);
          if (rd !== 0) return rd;
          return (b.profile?.avgRating ?? 0) - (a.profile?.avgRating ?? 0);
        })
        .slice(0, 6),
    [filtered],
  );

  const fastest = useMemo(
    () =>
      [...filtered]
        .sort((a, b) => {
          const aPrep = a.settings?.avgPrepTimeMins ?? Infinity;
          const bPrep = b.settings?.avgPrepTimeMins ?? Infinity;
          return aPrep - bPrep;
        })
        .slice(0, 6),
    [filtered],
  );

  const isLoading = !isLocationReady || shopQuery.isLoading;
  const isError = !unassignedAddress && shopQuery.isError && !shopQuery.data;
  const isFiltering = activeCuisine !== 'all' || !!deferredSearch;

  const clearFilters = () => {
    setActiveCuisine('all');
    setSearch('');
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <CustomerNavbar />

      <main className="flex-grow pb-24 md:pb-16">
        {/* Minimal Search Hero */}
        <HeroSection search={search} setSearch={setSearch} />

        {/* Category pills */}
        <CuisineChips
          filters={cuisineFilters}
          active={activeCuisine}
          onSelect={setActiveCuisine}
        />

        {/* Shop listings */}
        <div ref={shopsRef} className="mt-12 space-y-16">
          {isError ? (
            <section className="mx-auto max-w-7xl px-4 md:px-10">
              <div role="alert" className="flex flex-col items-center gap-4 rounded-2xl border border-border/40 bg-muted/30 p-10 text-center">
                <AlertCircle className="h-10 w-10 text-destructive" />
                <div>
                  <p className="text-[16px] font-bold text-foreground">Couldn&apos;t load shops</p>
                  <p className="mt-1 text-[14px] text-muted-foreground">Check your connection and try again.</p>
                </div>
                <button
                  type="button"
                  onClick={() => shopQuery.refetch()}
                  disabled={shopQuery.isFetching}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-[14px] font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
                >
                  <RefreshCw className={`h-4 w-4 ${shopQuery.isFetching ? 'animate-spin' : ''}`} /> Retry
                </button>
              </div>
            </section>
          ) : (
          <AnimatePresence mode="wait">
            {isFiltering ? (
              <motion.div
                key="filtered"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <ShopsSection
                  title="Results"
                  shops={filtered}
                  isLoading={isLoading}
                  onSeeAll={clearFilters}
                  seeAllLabel="Clear filters"
                />
              </motion.div>
            ) : (
              <motion.div
                key="default"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-16"
              >
                {/* Popular restaurants */}
                <ShopsSection
                  title="Popular Near You"
                  shops={featured}
                  isLoading={isLoading}
                />

                {/* Quickest section */}
                <div data-section="fastest">
                  <ShopsSection
                    title="Quickest Near You"
                    shops={fastest}
                    isLoading={isLoading}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          )}
          {!isLoading && !isError && location && shops.length === 0 && (
            <div className="text-center">
              <p className="text-sm">{unassignedAddress ? 'Add a delivery area or map pin to this saved address.' : 'Is ilaqe mein abhi koi restaurant nahi'}</p>
              <button type="button" onClick={() => setShowPrompt(true)} className="mt-2 rounded-full border border-border px-4 py-2 font-semibold">Change delivery location</button>
            </div>
          )}
          {!unassignedAddress && shopQuery.hasNextPage && (
            <div className="text-center">
              <button type="button" disabled={shopQuery.isFetchingNextPage} onClick={() => void shopQuery.fetchNextPage()} className="rounded-full border border-border px-5 py-2 font-semibold">
                {shopQuery.isFetchingNextPage ? 'Loading…' : shopQuery.isFetchNextPageError ? 'Retry loading restaurants' : 'Load more restaurants'}
              </button>
            </div>
          )}
        </div>
      </main>

      <CustomerFooter />
      <MobileBottomNav />
    </div>
  );
}