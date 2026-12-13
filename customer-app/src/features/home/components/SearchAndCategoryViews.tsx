'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Sparkles, X } from 'lucide-react';
import { AppImage } from '@/src/components/media/AppImage';
import { UiIcon } from '@/src/components/icons/UiIcon';
import ShopCard, { type ShopCardData } from '@/src/features/shops/components/ShopCard';
import type { CatalogDish, DealData, MenuItemData } from '@/features/shops/api/shopApi';
import { useCart } from '@/src/providers/CartContext';
import { useLocation } from '@/src/providers/LocationContext';
import { getShopDeliveryMetrics } from '@/src/lib/locationMath';
import { cn, formatCurrency } from '@/lib/utils';

export type AggregatedDish = {
  item: MenuItemData;
  categoryName: string;
  shopId: string;
  shopName: string;
  shopSlug: string;
};

export type AggregatedDeal = {
  deal: DealData;
  shopId: string;
  shopName: string;
  shopSlug: string;
};

// ─── Shared Circular Floating-Image Dish Card (Ref Image 1 Right & Image 2) ──

export function FloatingDishCard({
  dish,
  showPriceAndAdd = true,
  index = 0,
}: {
  dish: CatalogDish;
  showPriceAndAdd?: boolean;
  index?: number;
}) {
  const router = useRouter();
  const { addItem } = useCart();
  const [adding, setAdding] = useState(false);

  const { item, shopName, shopSlug, shopId } = dish;
  const href = `/shop/${shopSlug}/item/${item.id}`;
  const priceNum = Number(item.sellingPrice || 0);
  const hasModifiers = item.modifierGroups.length > 0;
  const requiresSelection =
    item.hasVariants ||
    item.modifierGroups.some((g) => g.isRequired || g.minSelect > 0);

  const handleQuickAdd = async () => {
    if (requiresSelection) {
      router.push(href);
      return;
    }

    setAdding(true);
    try {
      await addItem({
        shopId,
        menuItemId: item.id,
        quantity: 1,
      });
    } catch {
      // CartContext handles confirmation & error toasts
    } finally {
      setAdding(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: Math.min(index * 0.04, 0.24) }}
      whileTap={{ scale: 0.97 }}
      className="relative mt-9"
    >
      <Link
        href={href}
        className="block rounded-[24px] bg-white dark:bg-card px-3.5 pt-12 pb-3.5 shadow-[0_12px_30px_rgba(150,150,154,0.16)] border border-[#F3F5F8] dark:border-border/50 transition-shadow hover:shadow-[0_16px_36px_rgba(24,28,46,0.12)]"
      >
        {/* Floating food photo overlapping top edge */}
        <div className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 h-[86px] w-[114px] rounded-[20px] overflow-hidden shadow-[0_12px_18px_rgba(24,28,46,0.16)] bg-[#FFEBE4]">
          <AppImage
            image={item.image ?? item.imageUrl}
            alt={item.name}
            fill
            sizes="120px"
            fallback="item"
          />
        </div>

        <h3 className="font-display text-[15px] font-bold text-[#181C2E] dark:text-foreground truncate leading-snug">
          {item.name}
        </h3>
        <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
          <p className="text-[12.5px] text-[#646982] dark:text-muted-foreground truncate">
            {shopName}
          </p>
          {hasModifiers && !requiresSelection && (
            <span className="shrink-0 rounded-full bg-[#FFEBE4] px-2 py-0.5 text-[9.5px] font-bold text-[#FF7622]">
              Customise
            </span>
          )}
        </div>

        {showPriceAndAdd && (
          <div className="mt-2.5 flex min-h-11 items-center pr-12">
            <span className="text-[15px] font-bold text-[#181C2E] dark:text-foreground">
              {formatCurrency(priceNum)}
            </span>
          </div>
        )}
      </Link>
      {showPriceAndAdd && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.84 }}
          onClick={handleQuickAdd}
          disabled={adding}
          aria-label={requiresSelection ? `Customize ${item.name}` : `Add ${item.name} to cart`}
          className="absolute bottom-4 right-4 flex size-11 items-center justify-center rounded-full bg-[#FF7622] text-white shadow-warm transition hover:brightness-105 disabled:opacity-60"
        >
          <UiIcon name="plus" className="h-4 w-4" />
        </motion.button>
      )}
    </motion.div>
  );
}

// ─── Dedicated Search View (Reference Image 1 Right) ─────────────────────────

export function SearchView({
  search,
  setSearch,
  recentKeywords,
  onSaveKeyword,
  shops,
  dishes,
  loading, failed, onRetry, loadMore, loadingMore, loadMoreFailed,
  dishesLoading, dishesFailed, onRetryDishes, loadMoreDishes, loadingMoreDishes, loadMoreDishesFailed,
  onBack,
}: {
  search: string;
  setSearch: (v: string) => void;
  recentKeywords: string[];
  onSaveKeyword: (kw: string) => void;
  shops: ShopCardData[];
  dishes: CatalogDish[];
  dishesLoading: boolean;
  dishesFailed: boolean;
  onRetryDishes: () => void;
  loadMoreDishes?: () => void;
  loadingMoreDishes: boolean;
  loadMoreDishesFailed: boolean;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  loadMore?: () => void;
  loadingMore: boolean;
  loadMoreFailed: boolean;
  onBack: () => void;
}) {
  const { cartCount } = useCart();
  const { location, setShowPrompt } = useLocation();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const q = search.trim().toLowerCase();

  const restaurants = shops.filter(shop => shop.profile);
  const matchingShops = q ? restaurants : restaurants.slice(0, 4);

  const matchingDishes = q ? dishes : dishes.slice(0, 8);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (search.trim()) {
      onSaveKeyword(search.trim());
    }
  };

  return (
    <motion.div
      key="search-view"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.22 }}
      className="mx-auto max-w-2xl px-5 pt-4 pb-28"
    >
      {/* Top Bar: Back + Search + Bag */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onBack}
            aria-label="Back to home"
            className="flex h-[45px] w-[45px] items-center justify-center rounded-full bg-[#ECF0F4] text-[#181C2E] hover:bg-[#E2E7EE] transition"
          >
            <UiIcon name="back" className="h-5 w-5" />
          </motion.button>
          <h1 className="font-display text-[17px] font-bold text-[#181C2E] dark:text-foreground">
            Search
          </h1>
        </div>

        <Link href="/cart" aria-label={cartCount > 0 ? `Cart (${cartCount})` : 'Open cart'}>
          <motion.div
            whileTap={{ scale: 0.92 }}
            className="relative flex h-[45px] w-[45px] items-center justify-center rounded-full bg-[#181C2E] text-white"
          >
            <UiIcon name="bag" className="h-5 w-5" />
            {cartCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-[#FF7622] px-1 text-[12px] font-bold text-white">
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </motion.div>
        </Link>
      </div>

      {/* Search Input */}
      <form onSubmit={handleSubmit} role="search" aria-label="Restaurant and dish search">
        <div className="flex h-[56px] items-center gap-3 rounded-[12px] bg-[#F6F6F6] dark:bg-input px-4">
          <UiIcon name="search" className="h-[18px] w-[18px] text-[#A0A5BA] shrink-0" />
          <input
            ref={inputRef}
            autoFocus
            type="search"
            aria-label="Search restaurants and dishes"
            maxLength={200}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pizza, Zinger Burger, Karahi..."
            className="w-full bg-transparent text-[14.5px] text-[#181C2E] dark:text-foreground placeholder:text-[#A0A5BA] focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#CDCDCF] text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </form>
      <button type="button" onClick={() => setShowPrompt(true)} className="mt-3 min-h-11 text-left text-sm font-medium text-primary underline underline-offset-4">
        {location?.area ? `Delivery location: ${location.area}` : 'Choose a delivery location'}
      </button>

      {/* Recent Keywords */}
      {recentKeywords.length > 0 && (
        <section className="mt-6">
          <h2 className="font-display text-[18px] font-normal text-[#32343E] dark:text-foreground mb-3">
            Recent Keywords
          </h2>
          <div className="flex gap-2.5 overflow-x-auto scrollbar-hide pb-1">
            {recentKeywords.map((kw) => {
              const active = search.trim().toLowerCase() === kw.toLowerCase();
              return (
                <button
                  key={kw}
                  type="button"
                  onClick={() => setSearch(kw)}
                  className={cn(
                    'shrink-0 rounded-full border px-4 py-2.5 text-[14px] transition-colors',
                    active
                      ? 'border-[#FF7622] bg-[#FFEBE4] text-[#FF7622] font-semibold'
                      : 'border-[#EDEDED] bg-white dark:bg-card text-[#181C2E] dark:text-foreground hover:border-[#FF7622]/40'
                  )}
                >
                  {kw}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Suggested Restaurants */}
      <section className="mt-7" aria-busy={loading}>
        <h2 className="font-display text-[18px] font-normal text-[#32343E] dark:text-foreground mb-2">
          {q ? 'Matching Restaurants' : 'Suggested Restaurants'}
        </h2>
        {loading ? <p role="status" className="py-4 text-sm text-muted-foreground">Finding restaurants…</p> : failed ? (
          <div className="py-4 text-sm"><p role="status">Could not load restaurants.</p><button type="button" onClick={onRetry} className="mt-2 underline">Try again</button></div>
        ) : matchingShops.length === 0 ? (
          <p role="status" className="py-4 text-[13px] text-muted-foreground">
            {q ? `No restaurants matched “${search.trim()}”. Try another search or change your delivery location.` : 'No restaurants are available for this location.'}
          </p>
        ) : (
          <div className="divide-y divide-[#EBEBEB] dark:divide-border/60">
            {matchingShops.map((shop) => {
              const p = shop.profile!;
              const slug = p.slug || p.shopName.toLowerCase().replace(/\s+/g, '-');
              const metrics = getShopDeliveryMetrics(location, shop);
              return (
                <Link
                  key={shop.id}
                  href={`/shop/${slug}`}
                  onClick={() => {
                    if (search.trim()) onSaveKeyword(search.trim());
                  }}
                  className="flex items-center gap-3.5 py-3.5 group"
                >
                  <div className="relative h-[50px] w-[60px] shrink-0 overflow-hidden rounded-[10px] bg-[#ECF0F4]">
                    <AppImage
                      image={p.banner ?? p.bannerUrl ?? p.logo ?? p.logoUrl}
                      alt={p.shopName}
                      fill
                      sizes="64px"
                      fallback="shop"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[15.5px] font-normal text-[#181C2E] dark:text-foreground truncate group-hover:text-[#FF7622] transition-colors">
                      {p.shopName}
                    </p>
                    <div className="mt-1 flex items-center gap-3 text-[13.5px]">
                      <span className="inline-flex items-center gap-1 font-medium text-[#181C2E] dark:text-foreground">
                        <UiIcon name="star" className="h-4 w-4 text-[#FF7622]" />
                        {p.totalReviews > 0 && Number(p.avgRating) > 0 ? Number(p.avgRating).toFixed(1) : 'No ratings yet'}
                      </span>
                      {metrics.distanceKm !== null && (
                        <span className="text-[12px] text-[#646982]">
                          {metrics.distanceKm.toFixed(1)} km · {metrics.etaMinutes} min
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
        {!loading && !failed && loadMore && <button type="button" disabled={loadingMore} onClick={loadMore} className="mt-4 rounded-full border border-border px-4 py-2 text-sm font-semibold">
          {loadingMore ? 'Loading…' : loadMoreFailed ? 'Retry loading restaurants' : 'Load more restaurants'}
        </button>}
      </section>

      {(q || matchingDishes.length > 0) && (
        <section className="mt-7" aria-busy={dishesLoading}>
          <h2 className="mb-3 font-display text-[18px] text-[#32343E] dark:text-foreground">
            {q ? 'Matching dishes' : 'Popular Fast Food'}
          </h2>
          {dishesLoading ? (
            <p role="status" className="py-4 text-sm text-muted-foreground">Finding dishes…</p>
          ) : dishesFailed ? (
            <div className="py-4 text-sm">
              <p role="status">Could not load dishes.</p>
              <button type="button" onClick={onRetryDishes} className="mt-2 underline">Retry dish search</button>
            </div>
          ) : (
            <>
              {matchingDishes.length === 0 && <p role="status" className="py-4 text-sm text-muted-foreground">
                No dishes matched “{search.trim()}”.
              </p>}
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                {matchingDishes.map((dish, idx) => (
                  <FloatingDishCard key={dish.item.id} dish={dish} showPriceAndAdd={Boolean(q)} index={idx} />
                ))}
              </div>
              {q && loadMoreDishes && <button
                type="button"
                disabled={loadingMoreDishes}
                onClick={loadMoreDishes}
                className="mt-4 rounded-full border border-border px-4 py-2 text-sm font-semibold"
              >
                {loadingMoreDishes ? 'Loading…' : loadMoreDishesFailed ? 'Retry loading dishes' : 'Load more dishes'}
              </button>}
            </>
          )}
        </section>
      )}
    </motion.div>
  );
}

// ─── Category Browse View (Reference Image 2) ────────────────────────────────

export function CategoryBrowseView({
  activeCategory,
  categories,
  onSelectCategory,
  onBack,
  onOpenSearch,
  onOpenFilter,
  hasActiveFilters,
  dishes,
  shops,
  moreRestaurants,
  hasDeliveryFilter,
}: {
  activeCategory: string;
  categories: Array<{ id: string; label: string }>;
  onSelectCategory: (id: string) => void;
  onBack: () => void;
  onOpenSearch: () => void;
  onOpenFilter: () => void;
  hasActiveFilters: boolean;
  dishes: AggregatedDish[];
  shops: ShopCardData[];
  moreRestaurants: React.ReactNode;
  hasDeliveryFilter: boolean;
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const activeLabel =
    categories.find((c) => c.id === activeCategory)?.label ||
    (activeCategory === 'all' ? 'All Items' : activeCategory);

  return (
    <motion.div
      key="category-view"
      initial={{ opacity: 0, x: 18 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -12 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto max-w-2xl px-5 pt-4 pb-28"
    >
      {/* Top Bar: < [BURGER ▾] ... 🔍 ⚙️ */}
      <div className="flex items-center justify-between gap-2 mb-6 relative z-30">
        <div className="flex items-center gap-3 min-w-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onBack}
            aria-label="Back to home"
            className="flex h-[45px] w-[45px] shrink-0 items-center justify-center rounded-full bg-[#ECF0F4] text-[#181C2E] hover:bg-[#E2E7EE] transition"
          >
            <UiIcon name="back" className="h-5 w-5" />
          </motion.button>

          {/* Category Dropdown Pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setDropdownOpen((v) => !v)}
              className="flex items-center gap-2 rounded-full border border-[#ECF0F4] bg-white dark:bg-card px-4 py-2.5 text-[12px] font-bold uppercase tracking-wider text-[#181C2E] dark:text-foreground shadow-xs hover:border-[#FF7622]/40 transition"
            >
              <span className="truncate max-w-[120px]">{activeLabel}</span>
              <UiIcon name="polygon" className="h-2.5 w-2.5 text-[#FF7622]" />
            </button>

            <AnimatePresence>
              {dropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setDropdownOpen(false)}
                  />
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    className="absolute left-0 top-full mt-2 z-20 w-48 rounded-[18px] bg-white dark:bg-card p-1.5 shadow-[0_14px_32px_rgba(24,28,46,0.16)] border border-[#F0F2F6] dark:border-border"
                  >
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          onSelectCategory(cat.id);
                          setDropdownOpen(false);
                        }}
                        className={cn(
                          'w-full flex items-center justify-between rounded-[12px] px-3.5 py-2.5 text-left text-[13px] font-semibold transition-colors',
                          cat.id === activeCategory
                            ? 'bg-[#FFEBE4] text-[#FF7622]'
                            : 'text-[#181C2E] dark:text-foreground hover:bg-[#F6F6F6]'
                        )}
                      >
                        <span>{cat.label}</span>
                        {cat.id === activeCategory && (
                          <ChevronDown className="h-3.5 w-3.5 -rotate-90" />
                        )}
                      </button>
                    ))}
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onOpenSearch}
            aria-label="Search dishes"
            className="flex h-[45px] w-[45px] items-center justify-center rounded-full bg-[#181C2E] text-white shadow-sm"
          >
            <UiIcon name="search" className="h-[18px] w-[18px]" />
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onOpenFilter}
            aria-label="Filter results"
            className={cn(
              'relative flex h-[45px] w-[45px] items-center justify-center rounded-full transition-colors',
              hasActiveFilters
                ? 'bg-[#FF7622] text-white'
                : 'bg-[#ECF0F4] text-[#181C2E]'
            )}
          >
            <UiIcon name="filter" className="h-5 w-5" />
          </motion.button>
        </div>
      </div>

      {/* Popular [Category] 2-col Floating Dish Grid */}
      {dishes.length > 0 && (
        <section>
          <h2 className="font-display text-[20px] font-normal text-[#32343E] dark:text-foreground mb-3">
            Popular {activeCategory === 'all' ? 'Dishes' : activeLabel}
          </h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2">
            {dishes.slice(0, 8).map((dish, idx) => (
              <FloatingDishCard
                key={`${dish.shopId}-${dish.item.id}`}
                dish={dish}
                showPriceAndAdd
                index={idx}
              />
            ))}
          </div>
        </section>
      )}

      {/* Open Restaurants below */}
      <section className="mt-9">
        <h2 className="font-display text-[20px] font-normal text-[#32343E] dark:text-foreground mb-4">
          {hasDeliveryFilter ? 'Restaurants in your area' : 'All Restaurants'}
        </h2>
        {shops.length === 0 ? (
          <div className="rounded-[18px] bg-[#F6F6F6] p-6 text-center">
            <p className="text-[14px] font-semibold text-[#181C2E]">
              No {activeLabel.toLowerCase()} kitchens available right now
            </p>
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="mt-3 rounded-full bg-[#FF7622] px-5 py-2 text-[12px] font-bold text-white"
            >
              Browse All Categories
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {shops.map((shop) => (
              <ShopCard key={shop.id} shop={shop} />
            ))}
          </div>
        )}
        {moreRestaurants}
      </section>
    </motion.div>
  );
}

// ─── Hurry Offers Promo Modal (Reference Image 3 Right) ──────────────────────

export function HurryOffersModal({
  open,
  deal,
  onClose,
}: {
  open: boolean;
  deal: AggregatedDeal | null;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {open && deal && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#181C2E]/60 backdrop-blur-[2px]"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Special offer"
            initial={{ opacity: 0, scale: 0.88, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            className="relative w-full max-w-[330px] rounded-[30px] bg-gradient-to-b from-[#FFAA00] via-[#FF8C14] to-[#E96C00] px-6 pt-10 pb-7 text-center text-white shadow-[0_24px_60px_rgba(24,28,46,0.35)]"
          >
            {/* Floating Circle X button top right */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close offer"
              className="absolute -top-3.5 -right-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-[#FFE28A] text-[#FF7622] shadow-lg hover:scale-105 active:scale-95 transition"
            >
              <X className="h-5 w-5" strokeWidth={2.5} />
            </button>

            <Sparkles className="mx-auto mb-2 h-6 w-6 text-[#FFF4B8]" />

            <h2 className="font-display text-[32px] font-extrabold tracking-tight leading-none">
              Hurry Offers!
            </h2>

            <p className="mt-5 font-display text-[22px] font-bold tracking-wide">
              {deal.deal.title}
            </p>
            <p className="mt-2 text-[14px] text-white/95">
              Only {formatCurrency(Number(deal.deal.dealPrice || 0))} at{' '}
              <span className="font-bold">{deal.shopName}</span>
            </p>

            <Link
              href={`/shop/${deal.shopSlug}`}
              onClick={onClose}
              className="mt-7 flex h-[50px] w-full items-center justify-center rounded-[12px] border border-white/80 text-[14px] font-bold uppercase tracking-wider text-white hover:bg-white/15 active:scale-[0.98] transition"
            >
              VIEW OFFER
            </Link>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
