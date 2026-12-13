'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useDebounce } from 'use-debounce';
import { useQueries, useInfiniteQuery } from '@tanstack/react-query';
import {
  Beef,
  Coffee,
  Drumstick,
  Pizza,
  Sandwich,
  Sparkles,
  UtensilsCrossed,
  Flame,
  AlertCircle,
  RefreshCw,
  ChevronRight,
  Moon,
  Sun,
  MapPin,
  HelpCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { useTheme } from 'next-themes';
import { shopApi } from '@/features/shops/api/shopApi';
import ShopCard, { ShopCardSkeleton, type ShopCardData } from '@/src/features/shops/components/ShopCard';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import CustomerFooter from '@/src/layouts/CustomerFooter';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';
import { useLocation } from '@/src/providers/LocationContext';
import { getShopDeliveryMetrics } from '@/src/lib/locationMath';
import { useCart } from '@/src/providers/CartContext';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useAuthModal } from '@/src/providers/AuthModalProvider';
import { AppImage, type ImageData } from '@/src/components/media/AppImage';
import { InstallAppMenuItem } from '@/src/components/PwaInstall';
import { UiIcon } from '@/src/components/icons/UiIcon';
import {
  CategoryBrowseView,
  HurryOffersModal,
  SearchView,
  type AggregatedDeal,
  type AggregatedDish,
} from '@/src/features/home/components/SearchAndCategoryViews';
import { cn } from '@/lib/utils';

// ─── Types & Constants ────────────────────────────────────────────────────────

type CuisineFilter = {
  id: string;
  label: string;
  icon: typeof Sparkles;
  tint: string;
  image?: ImageData | string;
};
type SortMode = 'nearest' | 'popular' | 'fastest' | 'rating';
type HomeViewMode = 'home' | 'search' | 'category';

const RECENT_KEYWORDS_KEY = 'os_recent_keywords';
const OFFER_DISMISSED_KEY = 'os_hurry_offer_seen';

const CUISINE_ICON_MAP: Array<{ match: RegExp; icon: CuisineFilter['icon']; tint: string }> = [
  { match: /pizza|italian/i, icon: Pizza, tint: 'bg-[#FFEBE4] text-[#FF7622]' },
  { match: /burger|american/i, icon: Beef, tint: 'bg-amber-100 text-amber-600' },
  { match: /bbq|grill|desi|chicken/i, icon: Drumstick, tint: 'bg-orange-100 text-orange-600' },
  { match: /roll|shawarma|wrap|sandwich|hot dog/i, icon: Sandwich, tint: 'bg-emerald-100 text-emerald-600' },
  { match: /cafe|coffee|bakery|dessert/i, icon: Coffee, tint: 'bg-rose-100 text-rose-600' },
  { match: /spicy|hot/i, icon: Flame, tint: 'bg-red-100 text-red-600' },
];

const staggerList = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function normalizeCuisine(value: string | null | undefined) {
  if (!value) return '';
  return value.split(/[,&/]/)[0].trim();
}

function getCuisineMeta(label: string) {
  return (
    CUISINE_ICON_MAP.find(({ match }) => match.test(label)) ?? {
      icon: UtensilsCrossed,
      tint: 'bg-[#F0F5FA] text-[#181C2E]',
    }
  );
}

function getGreetingPeriod(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning!';
  if (hour < 17) return 'Good Afternoon!';
  return 'Good Evening!';
}

function filterShops(
  shops: ShopCardData[],
  activeCuisine: string,
  openOnly: boolean,
  maxPrepMins: number | null,
) {
  return shops.filter((shop) => {
    const p = shop.profile;
    if (!p) return false;
    if (openOnly && !(shop.isOpenNow ?? shop.isAcceptingOrders)) return false;
    if (maxPrepMins != null && (shop.settings?.avgPrepTimeMins ?? 25) > maxPrepMins) return false;

    const cuisine = normalizeCuisine(p.cuisineType);
    const fullCuisine = (p.cuisineType ?? '').toLowerCase();
    const matchesCuisine =
      activeCuisine === 'all' ||
      cuisine.toLowerCase() === activeCuisine.toLowerCase() ||
      fullCuisine.includes(activeCuisine.toLowerCase());
    return matchesCuisine;
  });
}

// ─── Mobile App Header (Figma Home V.1 Top Bar) ───────────────────────────────

function MobileHomeHeader({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { location, setShowPrompt } = useLocation();
  const { cartCount } = useCart();

  return (
    <header className="sticky top-0 z-40 bg-background/95 backdrop-blur-md lg:hidden">
      <div className="mx-auto flex max-w-2xl items-center justify-between px-5 pt-4 pb-3">
        {/* Left: Circular Menu + Deliver To */}
        <div className="flex items-center gap-3.5 min-w-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onOpenMenu}
            aria-label="Open menu"
            className="flex h-[45px] w-[45px] shrink-0 items-center justify-center rounded-full bg-[#ECF0F4] text-[#181C2E] transition hover:bg-[#E2E7EE]"
          >
            <UiIcon name="menu" className="h-5 w-5" />
          </motion.button>

          <button
            type="button"
            onClick={() => setShowPrompt(true)}
            aria-label="Change delivery location"
            className="flex flex-col items-start text-left min-w-0 group"
          >
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#FC6E2A]">
              DELIVER TO
            </span>
            <span className="flex items-center gap-1.5 text-[14px] font-medium text-[#646982] group-hover:text-[#181C2E] transition-colors max-w-[195px]">
              <span className="truncate">
                {location?.area && location?.city && location.area !== location.city
                  ? `${location.area}, ${location.city}`
                  : location?.area || location?.city || 'Select delivery area'}
              </span>
              <UiIcon name="polygon" className="h-2.5 w-2.5 shrink-0 text-[#181C2E]" />
            </span>
          </button>
        </div>

        {/* Right: Dark Circular Cart Bag + Orange Badge */}
        <Link href="/cart" aria-label={cartCount > 0 ? `Cart (${cartCount})` : 'Open cart'}>
          <motion.div
            whileTap={{ scale: 0.92 }}
            className="relative flex h-[45px] w-[45px] items-center justify-center rounded-full bg-[#181C2E] text-white shadow-sm"
          >
            <UiIcon name="bag" className="h-5 w-5" />
            <AnimatePresence>
              {cartCount > 0 && (
                <motion.span
                  key="header-cart-badge"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 26 }}
                  className="absolute -right-1 -top-1 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-[#FF7622] px-1 text-[12px] font-bold text-white shadow"
                >
                  {cartCount > 99 ? '99+' : cartCount}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.div>
        </Link>
      </div>
    </header>
  );
}

// ─── Mobile Slide-Over Menu Drawer ────────────────────────────────────────────

function MobileDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, isAuthenticated } = useCustomer();
  const { logout } = useAuth();
  const { showAuthModal } = useAuthModal();
  const { theme, setTheme } = useTheme();
  const { setShowPrompt, location } = useLocation();

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[70] bg-black/45 backdrop-blur-xs lg:hidden"
          />
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="fixed inset-y-0 left-0 z-[75] flex w-[82%] max-w-[320px] flex-col bg-background p-5 shadow-2xl lg:hidden"
          >
            <div className="flex items-center justify-between pb-5 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FFEBE4] text-[#FF7622] font-bold text-lg">
                  {user?.fullName?.charAt(0).toUpperCase() || 'O'}
                </div>
                <div className="min-w-0">
                  <p className="font-display text-[16px] font-bold text-foreground truncate">
                    {user?.fullName || 'Guest Foodie'}
                  </p>
                  <p className="text-[12px] text-muted-foreground truncate">
                    {user?.email || 'Sign in to track orders'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-foreground"
              >
                <UiIcon name="cross" className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex-1 space-y-2 overflow-y-auto">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setShowPrompt(true);
                }}
                className="flex w-full items-center justify-between rounded-[16px] bg-muted/70 px-4 py-3.5 text-left"
              >
                <span className="flex items-center gap-3 text-[14px] font-semibold text-foreground min-w-0">
                  <MapPin className="h-4 w-4 shrink-0 text-[#FF7622]" />
                  <span className="truncate">
                    {location?.fullAddress || location?.area || location?.city || 'Set Delivery Area'}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>

              {[
                { href: '/profile', label: 'Personal Profile', icon: 'user' as const, tint: 'text-[#FF7622]' },
                { href: '/orders', label: 'My Orders', icon: 'watch' as const, tint: 'text-sky-500' },
                { href: '/stash', label: 'Favourite Shops', icon: 'heart' as const, tint: 'text-rose-500' },
                { href: '/notifications', label: 'Notifications', icon: 'bell' as const, tint: 'text-amber-500' },
                { href: '/cart', label: 'My Cart', icon: 'bag' as const, tint: 'text-emerald-500' },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  className="flex items-center justify-between rounded-[16px] bg-muted/40 hover:bg-muted px-4 py-3.5 transition-colors"
                >
                  <span className="flex items-center gap-3 text-[14px] font-semibold text-foreground">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-card shadow-xs">
                      <UiIcon name={item.icon} className={cn('h-4 w-4', item.tint)} />
                    </span>
                    {item.label}
                  </span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </Link>
              ))}

              <InstallAppMenuItem />
              <Link
                href="/support"
                onClick={onClose}
                className="flex items-center justify-between rounded-[16px] bg-muted/40 hover:bg-muted px-4 py-3.5 transition-colors"
              >
                <span className="flex items-center gap-3 text-[14px] font-semibold text-foreground">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-card shadow-xs">
                    <HelpCircle className="h-4 w-4 text-violet-500" />
                  </span>
                  Help &amp; Support
                </span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Link>

              <button
                type="button"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="flex w-full items-center justify-between rounded-[16px] bg-muted/40 hover:bg-muted px-4 py-3.5 transition-colors"
              >
                <span className="flex items-center gap-3 text-[14px] font-semibold text-foreground">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-card shadow-xs">
                    {theme === 'dark' ? (
                      <Sun className="h-4 w-4 text-amber-400" />
                    ) : (
                      <Moon className="h-4 w-4 text-indigo-500" />
                    )}
                  </span>
                  {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                </span>
              </button>
            </div>

            <div className="pt-4 border-t border-border">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    logout('global');
                    onClose();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-[14px] bg-destructive/10 py-3.5 text-[14px] font-bold text-destructive"
                >
                  <UiIcon name="logout" className="h-4 w-4" />
                  Log Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    showAuthModal('login');
                  }}
                  className="w-full rounded-[14px] bg-[#FF7622] py-3.5 text-[14px] font-bold text-white shadow-warm"
                >
                  Sign In / Create Account
                </button>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

// ─── Filter Bottom Sheet ──────────────────────────────────────────────────────

function FilterBottomSheet({
  open,
  onClose,
  sortBy,
  setSortBy,
  openOnly,
  setOpenOnly,
  maxPrepMins,
  setMaxPrepMins,
  hasUserLocation,
  onReset,
}: {
  open: boolean;
  onClose: () => void;
  sortBy: SortMode;
  setSortBy: (v: SortMode) => void;
  openOnly: boolean;
  setOpenOnly: (v: boolean) => void;
  maxPrepMins: number | null;
  setMaxPrepMins: (v: number | null) => void;
  hasUserLocation: boolean;
  onReset: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[80] bg-black/45 backdrop-blur-xs"
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.45 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 90) onClose();
            }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="fixed inset-x-0 bottom-0 z-[85] mx-auto max-w-lg rounded-t-[28px] bg-card p-6 pb-8 shadow-2xl"
          >
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-border" />
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-display text-[18px] font-bold text-foreground">
                Filter your search
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close filter"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-foreground"
              >
                <UiIcon name="cross" className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-6">
              <div>
                <p className="text-[12px] font-bold uppercase tracking-wider text-muted-foreground mb-3">
                  Sort By
                </p>
                <div className="flex flex-wrap gap-2.5">
                  {[
                    ...(hasUserLocation ? [{ id: 'nearest' as const, label: 'Nearest First' }] : []),
                    { id: 'popular' as const, label: 'Most Popular' },
                    { id: 'fastest' as const, label: hasUserLocation ? 'Fastest Delivery' : 'Shortest Prep Time' },
                    { id: 'rating' as const, label: 'Top Rated' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSortBy(opt.id)}
                      className={cn(
                        'rounded-full px-4 py-2.5 text-[13px] font-bold transition-all',
                        sortBy === opt.id
                          ? 'bg-[#FF7622] text-white shadow-warm'
                          : 'bg-muted text-foreground hover:bg-muted/80',
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[12px] font-bold uppercase tracking-wider text-muted-foreground mb-3">
                  Preparation Time
                </p>
                <div className="flex flex-wrap gap-2.5">
                  {[
                    { value: null, label: 'Any Time' },
                    { value: 20, label: '≤ 20 min' },
                    { value: 30, label: '≤ 30 min' },
                    { value: 45, label: '≤ 45 min' },
                  ].map((opt) => (
                    <button
                      key={String(opt.value)}
                      type="button"
                      onClick={() => setMaxPrepMins(opt.value)}
                      className={cn(
                        'rounded-full px-4 py-2.5 text-[13px] font-bold transition-all',
                        maxPrepMins === opt.value
                          ? 'bg-[#FF7622] text-white shadow-warm'
                          : 'bg-muted text-foreground hover:bg-muted/80',
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-[16px] bg-muted/60 px-4 py-3.5">
                <div>
                  <p className="text-[14px] font-bold text-foreground">Open Restaurants Only</p>
                  <p className="text-[12px] text-muted-foreground">Hide currently closed shops</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={openOnly}
                  onClick={() => setOpenOnly(!openOnly)}
                  className={cn(
                    'relative h-7 w-12 rounded-full transition-colors',
                    openOnly ? 'bg-[#FF7622]' : 'bg-border',
                  )}
                >
                  <span
                    className={cn(
                      'absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow transition-transform',
                      openOnly && 'translate-x-5',
                    )}
                  />
                </button>
              </div>
            </div>

            <div className="mt-7 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onReset();
                  onClose();
                }}
                className="flex-1 rounded-[14px] bg-muted py-3.5 text-[14px] font-bold text-foreground"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-[2] rounded-[14px] bg-[#FF7622] py-3.5 text-[14px] font-bold uppercase tracking-wide text-white shadow-warm"
              >
                Apply Filter
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ─── Category Pill Rail (Figma Home V.1 "All Categories") ─────────────────────

function CategoryRail({
  filters,
  active,
  onSelect,
  onSeeAll,
}: {
  filters: CuisineFilter[];
  active: string;
  onSelect: (id: string) => void;
  onSeeAll: () => void;
}) {
  return (
    <section className="mx-auto max-w-7xl px-5 pt-2 pb-4 lg:px-10">
      <div className="mb-3.5 flex items-center justify-between">
        <h2 className="font-display text-[20px] font-normal text-[#32343E] dark:text-foreground">
          All Categories
        </h2>
        <button
          type="button"
          onClick={onSeeAll}
          className="inline-flex items-center gap-1 text-[15px] font-normal text-[#333333] dark:text-muted-foreground hover:text-[#FF7622] transition-colors"
        >
          <span>See All</span>
          <ChevronRight className="h-4 w-4 text-[#A0A5BA]" />
        </button>
      </div>

      <div className="flex gap-3.5 pb-3 pt-1 overflow-x-auto scrollbar-hide snap-x">
        {filters.map((f) => {
          const isActive = active === f.id;
          const Icon = f.icon;
          return (
            <motion.button
              key={f.id}
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => onSelect(f.id)}
              aria-pressed={isActive}
              className={cn(
                'relative snap-start flex h-[60px] shrink-0 items-center gap-3 rounded-full pl-2 pr-5 transition-shadow',
                isActive
                  ? 'text-[#181C2E] shadow-[0_12px_22px_rgba(255,210,124,0.42)]'
                  : 'bg-white dark:bg-card text-[#32343E] dark:text-foreground shadow-[0_12px_26px_rgba(150,150,154,0.14)] hover:shadow-[0_14px_28px_rgba(24,28,46,0.12)]',
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="home-category-pill"
                  transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                  className="absolute inset-0 rounded-full bg-[#FFD27C]"
                />
              )}
              <span
                className={cn(
                  'relative z-10 flex h-[44px] w-[44px] items-center justify-center rounded-full overflow-hidden',
                  isActive ? 'bg-white text-[#FF7622]' : f.tint,
                )}
              >
                {f.image ? (
                  <AppImage
                    image={f.image}
                    alt={f.label}
                    fill
                    sizes="44px"
                    fallback="item"
                  />
                ) : (
                  <Icon className="h-5 w-5" strokeWidth={2.2} />
                )}
              </span>
              <span className="relative z-10 text-[14px] font-bold whitespace-nowrap">
                {f.label}
              </span>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}

// ─── Shop Section ─────────────────────────────────────────────────────────────

function ShopsSection({
  title,
  shops,
  isLoading,
  skeletonCount = 4,
  onSeeAll,
  seeAllLabel = 'See All',
}: {
  title: string;
  shops: ShopCardData[];
  isLoading: boolean;
  skeletonCount?: number;
  onSeeAll?: () => void;
  seeAllLabel?: string;
}) {
  return (
    <section className="mx-auto max-w-7xl px-5 lg:px-10">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-[20px] lg:text-[22px] font-normal text-[#32343E] dark:text-foreground">
          {title}
        </h2>
        {onSeeAll && (
          <button
            type="button"
            onClick={onSeeAll}
            className="inline-flex items-center gap-1 text-[15px] font-normal text-[#333333] dark:text-muted-foreground hover:text-[#FF7622] transition-colors"
          >
            <span>{seeAllLabel}</span>
            <ChevronRight className="h-4 w-4 text-[#A0A5BA]" />
          </button>
        )}
      </div>

      <motion.div
        variants={staggerList}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7"
      >
        {isLoading
          ? Array.from({ length: skeletonCount }).map((_, i) => <ShopCardSkeleton key={i} />)
          : shops.map((shop) => <ShopCard key={shop.id} shop={shop} />)}
      </motion.div>

      {!isLoading && shops.length === 0 && (
        <div className="mt-2 rounded-[20px] bg-[#F6F6F6] p-8 text-center">
          <p className="font-display text-[16px] font-bold text-[#181C2E]">No restaurants found</p>
          <p className="mt-1 text-[13px] text-[#646982]">
            Try changing your location area or clearing active filters.
          </p>
        </div>
      )}
    </section>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function HomePage() {
  return <Suspense fallback={<p role="status" className="p-6">Loading restaurants…</p>}><HomePageClient /></Suspense>;
}

function HomePageClient() {
  const { user } = useCustomer();
  const { location, setShowPrompt, isLocationReady } = useLocation();

  const [localView, setLocalView] = useState<Exclude<HomeViewMode, 'search'>>('home');
  const params = useSearchParams();
  const viewMode: HomeViewMode = params.has('q') ? 'search' : localView;
  const search = (params.get('q') ?? '').slice(0, 200);
  function writeSearch(value: string | null, push = false) {
    const next = new URLSearchParams(window.location.search);
    if (value === null) next.delete('q');
    else next.set('q', value);
    const query = next.toString();
    window.history[push ? 'pushState' : 'replaceState'](null, '', query ? `/?${query}` : '/');
  }
  function setViewMode(mode: HomeViewMode) {
    if (mode === 'search') writeSearch('', true);
    else setLocalView(mode);
  }
  const [activeCuisine, setActiveCuisine] = useState('all');
  const [sortBy, setSortBy] = useState<SortMode>('nearest');
  const [openOnly, setOpenOnly] = useState(false);
  const [maxPrepMins, setMaxPrepMins] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [recentKeywords, setRecentKeywords] = useState<string[]>([
    'Burger',
    'Pizza',
    'Biryani',
    'Sandwich',
  ]);
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [greeting, setGreeting] = useState('Welcome!');

  const [restaurantSearch] = useDebounce(search.trim(), 250);
  const firstName = user?.fullName?.trim().split(/\s+/)[0] || 'Foodie';

  useEffect(() => {
    const timer = window.setTimeout(() => setGreeting(getGreetingPeriod()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(RECENT_KEYWORDS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const keywords = parsed.filter((value): value is string => typeof value === 'string' && value.trim().length > 0).slice(0, 8);
          if (keywords.length) queueMicrotask(() => setRecentKeywords(keywords));
        }
      }
    } catch {
      // Keep default keywords
    }
  }, []);

  const saveKeyword = (kw: string) => {
    const clean = kw.trim();
    if (!clean) return;
    setRecentKeywords((prev) => {
      const next = [clean, ...prev.filter((k) => k.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
      try {
        localStorage.setItem(RECENT_KEYWORDS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  };

  const deliveryFilter = location?.hasPin ? { lat: location.lat, lng: location.lng }
    : location?.zoneId ? { zoneId: location.zoneId } : {};
  const unassignedAddress = Boolean(location && !location.hasPin && !location.zoneId);
  const shopQuery = useInfiniteQuery({
    queryKey: ['customer-shops-home', deliveryFilter],
    queryFn: ({ pageParam, signal }) => shopApi.listShopsPage({ offset: pageParam, ...deliveryFilter }, signal),
    initialPageParam: 0,
    getNextPageParam: ({ pagination }) => {
      const next = pagination.offset + pagination.limit;
      return next < pagination.total ? next : undefined;
    },
    enabled: isLocationReady,
    staleTime: 60_000,
  });

  const shops = useMemo<ShopCardData[]>(
    () => shopQuery.data?.pages.flatMap(page => page.shops) ?? [],
    [shopQuery.data],
  );
  const searchQuery = useInfiniteQuery({
    queryKey: ['customer-restaurant-search', deliveryFilter, restaurantSearch],
    queryFn: ({ pageParam, signal }) => shopApi.listShopsPage({ offset: pageParam, search: restaurantSearch, ...deliveryFilter }, signal),
    initialPageParam: 0,
    getNextPageParam: ({ pagination }) => {
      const next = pagination.offset + pagination.limit;
      return next < pagination.total ? next : undefined;
    },
    enabled: viewMode === 'search' && Boolean(restaurantSearch) && isLocationReady,
    staleTime: 60_000,
  });

  const dishQuery = useInfiniteQuery({
    queryKey: ['customer-dish-search', deliveryFilter, restaurantSearch],
    queryFn: ({ pageParam, signal }) => shopApi.searchDishes({ offset: pageParam, search: restaurantSearch, ...deliveryFilter }, signal),
    initialPageParam: 0,
    getNextPageParam: ({ pagination }) => {
      const next = pagination.offset + pagination.limit;
      return next < pagination.total ? next : undefined;
    },
    enabled: viewMode === 'search' && Boolean(restaurantSearch) && isLocationReady,
    staleTime: 60_000,
  });

  // Aggregate real dishes & deals for featured dishes, category previews, and deals
  const topShopIds = useMemo(() => shops.slice(0, 5), [shops]);
  const menuQueries = useQueries({
    queries: topShopIds.map((s) => ({
      queryKey: ['shop-menu', s.id],
      queryFn: () => shopApi.getShopMenu(s.id),
      staleTime: 1000 * 60 * 3,
      enabled: shops.length > 0,
    })),
  });

  const aggregatedDishes = useMemo<AggregatedDish[]>(() => {
    const list: AggregatedDish[] = [];
    topShopIds.forEach((shop, idx) => {
      const menu = menuQueries[idx]?.data;
      if (!menu?.categories || !shop.profile) return;
      const slug = shop.profile.slug || shop.profile.shopName.toLowerCase().replace(/\s+/g, '-');
      for (const cat of menu.categories) {
        for (const item of cat.menuItems) {
          list.push({
            item,
            categoryName: cat.name,
            shopId: shop.id,
            shopName: shop.profile.shopName,
            shopSlug: slug,
          });
        }
      }
    });
    return list;
  }, [menuQueries, topShopIds]);

  const activeDeal = useMemo<AggregatedDeal | null>(() => {
    for (let i = 0; i < topShopIds.length; i++) {
      const shop = topShopIds[i];
      const deals = menuQueries[i]?.data?.deals;
      if (deals?.length && shop.profile) {
        const slug = shop.profile.slug || shop.profile.shopName.toLowerCase().replace(/\s+/g, '-');
        return {
          deal: deals[0],
          shopId: shop.id,
          shopName: shop.profile.shopName,
          shopSlug: slug,
        };
      }
    }
    return null;
  }, [menuQueries, topShopIds]);

  // Show Hurry Offers promo modal once per session if a live deal exists
  useEffect(() => {
    if (!activeDeal || viewMode !== 'home') return;
    try {
      if (sessionStorage.getItem(OFFER_DISMISSED_KEY)) return;
      const timer = setTimeout(() => setOfferModalOpen(true), 900);
      return () => clearTimeout(timer);
    } catch {
      return;
    }
  }, [activeDeal, viewMode]);

  const closeOfferModal = () => {
    setOfferModalOpen(false);
    try {
      sessionStorage.setItem(OFFER_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage error
    }
  };

  // Build category pills using cuisine types AND real dish thumbnails when available
  const cuisineFilters = useMemo<CuisineFilter[]>(() => {
    const labels = Array.from(
      new Set(shops.map((s) => normalizeCuisine(s.profile?.cuisineType)).filter(Boolean)),
    ).slice(0, 8);

    return [
      { id: 'all', label: 'All', icon: Sparkles, tint: 'bg-[#FFEBE4] text-[#FF7622]' },
      ...labels.map((label) => {
        const meta = getCuisineMeta(label);
        const sampleDish = aggregatedDishes.find(
          (d) =>
            d.categoryName.toLowerCase().includes(label.toLowerCase()) ||
            d.item.name.toLowerCase().includes(label.toLowerCase())
        );
        return {
          id: label.toLowerCase(),
          label,
          icon: meta.icon,
          tint: meta.tint,
          image: sampleDish?.item.image ?? sampleDish?.item.imageUrl ?? undefined,
        };
      }),
    ];
  }, [aggregatedDishes, shops]);

  const hasUserLocation = Boolean(location?.hasPin);
  const hasDeliveryFilter = hasUserLocation || Boolean(location?.zoneId);

  // Location-aware, status-aware restaurant sorting
  const sortedFilteredShops = useMemo(() => {
    const list = filterShops(shops, activeCuisine, openOnly, maxPrepMins);
    return [...list].sort((a, b) => {
      // Open shops always before closed shops unless explicitly sorting otherwise
      const aOpen = a.isOpenNow ?? a.isAcceptingOrders;
      const bOpen = b.isOpenNow ?? b.isAcceptingOrders;
      if (aOpen !== bOpen) {
        return aOpen ? -1 : 1;
      }

      if (sortBy === 'nearest' && hasUserLocation) {
        const ma = getShopDeliveryMetrics(location, a);
        const mb = getShopDeliveryMetrics(location, b);
        if (ma.withinRadius !== mb.withinRadius) return ma.withinRadius ? -1 : 1;
        if (ma.distanceKm !== null && mb.distanceKm !== null) {
          return ma.distanceKm - mb.distanceKm;
        }
        if (ma.sameCity !== mb.sameCity) return ma.sameCity ? -1 : 1;
      }

      if (sortBy === 'fastest') {
        return getShopDeliveryMetrics(location, a).etaMinutes - getShopDeliveryMetrics(location, b).etaMinutes;
      }
      if (sortBy === 'rating') {
        return (b.profile?.avgRating ?? 0) - (a.profile?.avgRating ?? 0);
      }

      const rd = (b.profile?.totalReviews ?? 0) - (a.profile?.totalReviews ?? 0);
      if (rd !== 0) return rd;
      return (b.profile?.avgRating ?? 0) - (a.profile?.avgRating ?? 0);
    });
  }, [shops, activeCuisine, openOnly, maxPrepMins, sortBy, hasUserLocation, location]);

  const categoryDishes = useMemo(() => {
    if (activeCuisine === 'all') return aggregatedDishes;
    return aggregatedDishes.filter(
      (d) =>
        d.categoryName.toLowerCase().includes(activeCuisine) ||
        d.item.name.toLowerCase().includes(activeCuisine) ||
        shops
          .find((s) => s.id === d.shopId)
          ?.profile?.cuisineType?.toLowerCase()
          .includes(activeCuisine)
    );
  }, [aggregatedDishes, activeCuisine, shops]);

  const isLoading = !isLocationReady || shopQuery.isLoading;
  const isError = shopQuery.isError && !shopQuery.data;
  const hasActiveFilters = sortBy !== 'nearest' || openOnly || maxPrepMins != null;
  const moreRestaurants = shopQuery.hasNextPage && (
    <div className="mt-4 text-center">
      <button type="button" disabled={shopQuery.isFetchingNextPage} onClick={() => void shopQuery.fetchNextPage()} className="rounded-full border border-border px-5 py-2 font-semibold">
        {shopQuery.isFetchingNextPage ? 'Loading…' : shopQuery.isFetchNextPageError ? 'Retry loading restaurants' : 'Load more restaurants'}
      </button>
    </div>
  );

  const handleSelectHomeCategory = (id: string) => {
    setActiveCuisine(id);
    if (id !== 'all') {
      setViewMode('category');
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Desktop Navbar on lg+; Mobile native header below lg */}
      <div className="hidden lg:block">
        <CustomerNavbar />
      </div>

      {viewMode === 'home' && (
        <MobileHomeHeader onOpenMenu={() => setDrawerOpen(true)} />
      )}
      <MobileDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      <FilterBottomSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        sortBy={sortBy}
        setSortBy={setSortBy}
        openOnly={openOnly}
        setOpenOnly={setOpenOnly}
        maxPrepMins={maxPrepMins}
        setMaxPrepMins={setMaxPrepMins}
        hasUserLocation={hasUserLocation}
        onReset={() => {
          setSortBy('nearest');
          setOpenOnly(false);
          setMaxPrepMins(null);
        }}
      />

      <HurryOffersModal
        open={offerModalOpen}
        deal={activeDeal}
        onClose={closeOfferModal}
      />

      <main className="flex-grow pb-28 lg:pb-16">
        <AnimatePresence mode="wait">
          {viewMode === 'search' ? (
            <SearchView
              search={search}
              setSearch={writeSearch}
              recentKeywords={recentKeywords}
              onSaveKeyword={saveKeyword}
              shops={search.trim() ? searchQuery.data?.pages.flatMap(page => page.shops) ?? [] : shops}
              dishes={search.trim() ? dishQuery.data?.pages.flatMap(page => page.dishes) ?? [] : aggregatedDishes}
              dishesLoading={Boolean(search.trim()) && (!isLocationReady || search.trim() !== restaurantSearch || dishQuery.isLoading)}
              dishesFailed={dishQuery.isError && !dishQuery.data}
              onRetryDishes={() => void dishQuery.refetch()}
              loadMoreDishes={dishQuery.hasNextPage ? () => void dishQuery.fetchNextPage() : undefined}
              loadingMoreDishes={dishQuery.isFetchingNextPage}
              loadMoreDishesFailed={dishQuery.isFetchNextPageError}
              loading={search.trim() ? !isLocationReady || search.trim() !== restaurantSearch || searchQuery.isLoading : isLoading}
              failed={search.trim() ? searchQuery.isError && !searchQuery.data : isError}
              onRetry={() => void (search.trim() ? searchQuery.refetch() : shopQuery.refetch())}
              loadMore={search.trim() && searchQuery.hasNextPage ? () => void searchQuery.fetchNextPage() : undefined}
              loadingMore={searchQuery.isFetchingNextPage}
              loadMoreFailed={searchQuery.isFetchNextPageError}
              onBack={() => {
                writeSearch(null);
              }}
            />
          ) : viewMode === 'category' ? (
            <CategoryBrowseView
              activeCategory={activeCuisine}
              categories={cuisineFilters.map(({ id, label }) => ({ id, label }))}
              onSelectCategory={(id) => setActiveCuisine(id)}
              onBack={() => {
                setActiveCuisine('all');
                setViewMode('home');
              }}
              onOpenSearch={() => setViewMode('search')}
              onOpenFilter={() => setFilterOpen(true)}
              hasActiveFilters={hasActiveFilters}
              dishes={categoryDishes}
              shops={sortedFilteredShops}
              moreRestaurants={moreRestaurants}
              hasDeliveryFilter={hasDeliveryFilter}
            />
          ) : (
            <motion.div
              key="home-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {/* Greeting + Search Bar (Ref Image 1 Left) */}
              <section className="mx-auto max-w-7xl px-5 pt-2 pb-4 lg:px-10 lg:pt-8 lg:pb-6">
                {/* Desktop location chip */}
                <div className="hidden lg:flex items-center gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => setShowPrompt(true)}
                    className="inline-flex items-center gap-2 rounded-full bg-muted px-3.5 py-1.5 text-[13px] font-semibold text-foreground hover:bg-muted/80 transition"
                  >
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#FC6E2A]">
                      DELIVER TO
                    </span>
                    <span>
                      {location?.area || location?.city || 'Select delivery area'}
                    </span>
                    <UiIcon name="polygon" className="h-2.5 w-2.5" />
                  </button>
                </div>

                {/* Unobtrusive location hint banner if user hasn't picked an area yet */}
                {isLocationReady && !hasDeliveryFilter && (
                  <motion.button
                    type="button"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    onClick={() => setShowPrompt(true)}
                    className="mb-3 flex w-full max-w-2xl items-center justify-between rounded-[14px] bg-[#FFF5EF] border border-[#FF7622]/20 px-4 py-2.5 text-left hover:border-[#FF7622]/45 transition"
                  >
                    <span className="flex items-center gap-2.5 text-[12.5px] font-medium text-[#181C2E]">
                      <MapPin className="h-4 w-4 shrink-0 text-[#FF7622]" />
                      <span>{unassignedAddress ? 'Add a delivery area or map pin to check delivery for your address.' : 'Browse all restaurants or set a location to check delivery.'}</span>
                    </span>
                    <span className="text-[12px] font-bold text-[#FF7622] shrink-0 ml-2">
                      Set delivery location
                    </span>
                  </motion.button>
                )}

                <p className="text-[16px] lg:text-[22px] text-[#1E1D1D] dark:text-foreground">
                  <span>Hey {firstName}, </span>
                  <strong className="font-bold">{greeting}</strong>
                </p>

                {/* Interactive Search Trigger + Quick Filter */}
                <div className="mt-4 flex items-center gap-2.5 max-w-2xl">
                  <button
                    type="button"
                    onClick={() => setViewMode('search')}
                    className="flex h-[58px] flex-1 items-center gap-3 rounded-[12px] bg-[#F6F6F6] dark:bg-input px-4 text-left hover:bg-[#EFEFF1] transition-colors"
                  >
                    <UiIcon name="search" className="h-[18px] w-[18px] text-[#A0A5BA]" />
                    <span className="text-[14.5px] text-[#676767] dark:text-muted-foreground">
                      Search dishes, restaurants
                    </span>
                  </button>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={() => setFilterOpen(true)}
                    aria-label="Filter restaurants"
                    className={cn(
                      'relative flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-[12px] transition-colors',
                      hasActiveFilters
                        ? 'bg-[#FF7622] text-white shadow-warm'
                        : 'bg-[#F6F6F6] dark:bg-input text-[#181C2E] dark:text-foreground hover:bg-[#ECF0F4]',
                    )}
                  >
                    <UiIcon name="filter" className="h-5 w-5" />
                    {hasActiveFilters && (
                      <span className="absolute top-3 right-3 h-2 w-2 rounded-full bg-[#FFD27C]" />
                    )}
                  </motion.button>
                </div>
              </section>

              {/* Category Rail */}
              <CategoryRail
                filters={cuisineFilters}
                active={activeCuisine}
                onSelect={handleSelectHomeCategory}
                onSeeAll={() => setViewMode('category')}
              />

              {/* Open Restaurants + Nearest Kitchens */}
              <div className="mt-3 space-y-9">
                {isError ? (
                  <section className="mx-auto max-w-7xl px-5 lg:px-10">
                    <div
                      role="alert"
                      className="flex flex-col items-center gap-4 rounded-[20px] border border-border bg-card p-8 text-center shadow-soft"
                    >
                      <AlertCircle className="h-10 w-10 text-destructive" />
                      <div>
                        <p className="text-[16px] font-bold text-foreground">
                          Couldn&apos;t load restaurants
                        </p>
                        <p className="mt-1 text-[13px] text-muted-foreground">
                          Check your connection and try again.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => shopQuery.refetch()}
                        disabled={shopQuery.isFetching}
                        className="inline-flex items-center gap-2 rounded-full bg-[#FF7622] px-6 py-2.5 text-[14px] font-bold text-white shadow-warm transition hover:opacity-95 disabled:opacity-50"
                      >
                        <RefreshCw
                          className={cn('h-4 w-4', shopQuery.isFetching && 'animate-spin')}
                        />
                        Retry
                      </button>
                    </div>
                  </section>
                ) : (
                  <>
                  {!isLoading && shops.length === 0 && hasDeliveryFilter ? (
                    <div className="mx-5 rounded-[20px] bg-muted/50 p-6 text-center">
                      <p role="status" className="text-sm">No restaurants are available in this area yet.</p>
                      <button type="button" onClick={() => setShowPrompt(true)} className="mt-2 rounded-full border border-border px-4 py-2 font-semibold">Change delivery location</button>
                    </div>
                  ) : (
                    <ShopsSection title={hasDeliveryFilter ? 'Restaurants in your area' : 'All Restaurants'} shops={sortedFilteredShops} isLoading={isLoading}
                      onSeeAll={() => setViewMode('category')} seeAllLabel="See All" />
                  )}
                  {moreRestaurants}
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <div className="hidden lg:block">
        <CustomerFooter />
      </div>
      <MobileBottomNav />
    </div>
  );
}
