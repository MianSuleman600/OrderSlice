'use client';

import { useMemo, useRef, useState, type ComponentType } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  AlertCircle, ArrowLeft, Beef, ChevronDown, Clock, CupSoda, Drumstick,
  Flame, LayoutGrid, MapPin, Pizza, Plus, Sandwich, Search, ShoppingBag,
  Star, Tag, Truck, Utensils, X,
} from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { shopApi, type ShopDetail } from '@/features/shops/api/shopApi';
import { reviewApi } from '@/features/feedback/api/reviewApi';
import { AppImage } from '@/src/components/media/AppImage';
import { ReportImage } from '@/src/components/media/ReportImage';
import ShareMenu from '@/src/components/ShareMenu';
import { useCart } from '@/src/providers/CartContext';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import { useLocation } from '@/src/providers/LocationContext';
import CustomerFooter from '@/src/layouts/CustomerFooter';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';
import { cn, formatCurrency } from '@/lib/utils';
import DealCard from './DealCard';

type Category = Awaited<ReturnType<typeof shopApi.getShopMenuListing>>['categories'][number];
type Dish = Category['menuItems'][number];
type Filter = { key: string; name: string; icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>; category?: Category };

const LIMIT_DESCRIPTION = 90;
const categoryStyles = [
  { match: /shawarma|wrap|roll/i, icon: Sandwich },
  { match: /pizza/i, icon: Pizza },
  { match: /drink|beverage|soda|juice|cola|coffee|chai/i, icon: CupSoda },
  { match: /burger|patty/i, icon: Beef },
  { match: /sandwich/i, icon: Sandwich },
  { match: /wing|chicken|side/i, icon: Drumstick },
];

function categoryLabel(name: string) {
  if (/^drinks?$/i.test(name.trim())) return 'Drinks';
  return name.trim();
}

function categoryIcon(name: string) {
  return categoryStyles.find(({ match }) => match.test(name))?.icon ?? Utensils;
}

function MenuDish({ item, slug, shopId, drinks = false }: {
  item: Dish; slug: string; shopId: string; drinks?: boolean;
}) {
  const { addItem, isAdding } = useCart();
  const [adding, setAdding] = useState(false);
  const href = '/shop/' + slug + '/item/' + item.id;
  const requiresChoice = item.variants.length > 1 || item.modifierGroups.length > 0;
  const unavailable = item.hasVariants && item.variants.length === 0;
  const price = item.variants.length ? Math.min(...item.variants.map(variant => Number(variant.sellingPrice))) : Number(item.sellingPrice);
  const description = item.description?.trim();
  const snippet = description && description.length > LIMIT_DESCRIPTION
    ? description.slice(0, LIMIT_DESCRIPTION).replace(/\s+\S*$/, '') + '…'
    : description;
  const badge = item.itemBadge === 'bestseller' ? 'Bestseller'
    : item.itemBadge === 'new' ? 'New' : item.itemBadge === 'featured' ? 'Featured' : null;
  const hasImage = Boolean(item.image?.src || item.imageUrl);
  const ImageIcon = drinks ? CupSoda : Utensils;
  const actionClass = 'grid size-10 shrink-0 place-items-center rounded-full bg-[#181c2e] text-white ring-2 ring-card transition hover:bg-[#be4e0a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:active:scale-90 disabled:opacity-50';

  async function quickAdd() {
    setAdding(true);
    try {
      await addItem({ shopId, menuItemId: item.id, variantId: item.variants[0]?.id, quantity: 1 });
    } catch {
      // The cart provider surfaces API failures and handles cancellation.
    } finally {
      setAdding(false);
    }
  }

  return (
    <article className={cn(
      'group relative overflow-visible rounded-[20px] border border-border/80 bg-card p-2 shadow-soft transition-colors hover:border-primary/50',
      drinks ? 'grid min-h-[124px] grid-cols-[104px_minmax(0,1fr)] items-stretch gap-2 sm:grid-cols-[116px_minmax(0,1fr)]' : 'flex min-w-0 flex-col',
    )}>
      <Link href={href} tabIndex={-1} aria-hidden="true" className={cn(
        'relative block overflow-hidden rounded-[15px] bg-muted',
        drinks ? 'min-h-28' : 'aspect-[5/4]',
      )}>
        {hasImage ? (
          <AppImage image={item.image} alternate={item.imageUrl} alt="" fill fit={drinks ? 'contain' : 'cover'}
            sizes={drinks ? '(min-width: 640px) 116px, 104px' : '(min-width: 1024px) 245px, (min-width: 640px) 29vw, 45vw'}
            imageClassName={cn('motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.03]', drinks && 'p-2')} />
        ) : <span className="absolute inset-0 grid place-items-center text-muted-foreground"><ImageIcon size={31} /></span>}
        {badge && !drinks && <span className="absolute bottom-2 left-2 rounded-full bg-card/95 px-2 py-1 text-[10px] font-bold leading-none text-foreground shadow-sm">{badge}</span>}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col px-1.5 pb-1 pt-2">
        <Link href={href} className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          <h3 className="line-clamp-2 text-[15px] font-extrabold leading-[1.22] text-foreground sm:text-base">{item.name}</h3>
        </Link>
        {snippet && !drinks && <p className="mt-1 hidden text-xs leading-relaxed text-muted-foreground sm:line-clamp-1">{snippet}</p>}
        {drinks && requiresChoice && !unavailable && <p className="mt-1 text-xs text-muted-foreground">Choose a size</p>}
        <div className="mt-auto flex min-w-0 items-end justify-between gap-1 pt-3">
          <p className="min-w-0 text-sm font-extrabold leading-none text-foreground tabular-nums">
            {item.variants.length > 1 && <span className="mb-1 block text-[10px] font-semibold text-muted-foreground">From</span>}
            {formatCurrency(price)}
          </p>
          {unavailable ? <span className="text-xs font-semibold text-muted-foreground">Unavailable</span>
            : requiresChoice ? <Link href={href} aria-label={'Customize ' + item.name} className={actionClass}><Plus size={17} aria-hidden="true" /></Link>
            : <button type="button" aria-label={'Add ' + item.name} aria-busy={adding} disabled={adding || isAdding} className={actionClass} onClick={() => void quickAdd()}>
              {adding ? <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" /> : <Plus size={17} aria-hidden="true" />}
            </button>}
        </div>
      </div>
    </article>
  );
}

function ShopOverview({ shop, slug, onReviews }: { shop: ShopDetail; slug: string; onReviews: () => void }) {
  const { location } = useLocation();
  const hasShopCover = Boolean(shop.banner?.src || shop.bannerUrl);
  const { data: banners } = useQuery({
    queryKey: ['customer-shop-banners', shop.id],
    queryFn: () => shopApi.getShopBanners(shop.id),
    enabled: !hasShopCover,
    staleTime: 5 * 60 * 1000,
  });
  const banner = banners?.find(item => item.image?.src || item.imageUrl);
  const cover = hasShopCover ? shop.banner : banner?.image;
  const coverUrl = hasShopCover ? shop.bannerUrl : banner?.imageUrl;
  const deliveryFee = shop.settings?.deliveryFee;
  const fee = deliveryFee == null || deliveryFee === '' ? null : Number(deliveryFee);
  const prep = shop.settings?.avgPrepTimeMins;
  const closed = !shop.isAcceptingOrders || shop.isOpenNow === false;

  return (
    <section aria-labelledby="restaurant-name" className="mx-auto w-full max-w-6xl px-4 pt-3 sm:px-7 sm:pt-6">
      {(cover?.src || coverUrl) && (
        <div className="relative aspect-[2.15] max-h-[250px] w-full overflow-hidden rounded-[24px] bg-muted sm:aspect-[3.8]">
          <AppImage image={cover} alternate={coverUrl} alt={shop.shopName + ' cover'} fill priority sizes="(min-width: 1152px) 1096px, 100vw" />
          {cover?.assetId && <div className="absolute right-3 top-3"><ReportImage assetId={cover.assetId} compact /></div>}
        </div>
      )}
      <div className="flex items-start justify-between gap-3 py-4 sm:py-5">
        <div className="min-w-0">
          <h1 id="restaurant-name" className="break-words text-[29px] font-extrabold leading-none tracking-[-0.04em] text-foreground sm:text-4xl">{shop.shopName}</h1>
          {shop.city && <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin size={14} className="text-primary" aria-hidden="true" />{shop.city}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-foreground sm:text-sm">
            {shop.totalReviews > 0 && (
              <button type="button" onClick={onReviews} className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-secondary/55 px-2.5 text-secondary-foreground transition hover:bg-secondary">
                <Star size={14} className="fill-[#e88a15] text-[#e88a15]" aria-hidden="true" />
                {Number(shop.avgRating).toFixed(1)} <span className="opacity-80">({shop.totalReviews})</span>
                <span className="sr-only"> reviews</span>
              </button>
            )}
            {prep != null && prep > 0 && <span className="inline-flex items-center gap-1.5"><Clock size={15} className="text-primary" aria-hidden="true" />{prep} min prep</span>}
            {(location?.zoneId || location?.hasPin) && fee !== null && Number.isFinite(fee) && <span className="inline-flex items-center gap-1.5"><Truck size={15} className="text-primary" aria-hidden="true" />{fee === 0 ? 'Free delivery' : formatCurrency(fee) + ' delivery'}</span>}
            {closed && <span className="rounded-full bg-tertiary px-2.5 py-1 text-tertiary-foreground">{shop.isAcceptingOrders ? 'Closed now' : 'Orders paused'}</span>}
          </div>
        </div>
        <details className="group relative shrink-0 lg:hidden">
          <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1 rounded-full bg-muted px-3 text-xs font-bold text-foreground [&::-webkit-details-marker]:hidden">
            Share <ChevronDown size={13} className="transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="absolute right-0 top-full z-20 mt-2 rounded-2xl border border-border bg-card p-2 shadow-lift">
            <ShareMenu shopSlug={slug} shopName={shop.shopName} />
          </div>
        </details>
      </div>
    </section>
  );
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  const diffMins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return d.toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' });
}

function ReviewsList({ shopId }: { shopId: string }) {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['shop-reviews', shopId, page],
    queryFn: () => reviewApi.getShopReviews(shopId, page, 5),
    staleTime: 2 * 60 * 1000,
  });
  const { data: stats } = useQuery({
    queryKey: ['shop-rating-stats', shopId],
    queryFn: () => reviewApi.getShopRatingStats(shopId),
    staleTime: 2 * 60 * 1000,
  });

  const reviews = data?.reviews ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 5);

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-[18px] bg-muted" />
        ))}
      </div>
    );
  }

  if (isError) return <button type="button" onClick={() => void refetch()} className="rounded-full bg-muted px-4 py-2 text-sm font-semibold">Retry reviews</button>;

  if (reviews.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-[20px] bg-card border border-border/50 p-6 text-center">
        <Star className="h-7 w-7 text-muted-foreground/30" />
        <p className="text-sm font-bold text-muted-foreground">No reviews yet</p>

      </div>
    );
  }

  return (
    <div className="space-y-3">
      {stats && stats.total > 0 && (
        <details className="rounded-2xl border border-border bg-card px-4 py-3">
          <summary className="cursor-pointer text-sm font-bold">Rating breakdown</summary>
          <div className="mt-3 space-y-1.5">
            {[5, 4, 3, 2, 1].map(star => {
              const count = stats.distribution[star] ?? 0;
              return (
                <div key={star} className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="w-12">{star} {star === 1 ? 'star' : 'stars'}</span>
                  <div aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: (count / stats.total * 100) + '%' }} />
                  </div>
                  <span className="w-5 text-right tabular-nums">{count}</span>
                </div>
              );
            })}
          </div>
        </details>
      )}
      {reviews.map((review) => (
        <div key={review.id} className="rounded-[18px] bg-card border border-border/50 p-4 shadow-xs">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFEBE4] text-xs font-bold text-[#FF7622]">
              {review.customer?.profile?.fullName?.charAt(0)?.toUpperCase() ?? 'A'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-foreground truncate">
                {review.customer?.profile?.fullName ?? 'Customer'}
              </p>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      size={12}
                      className={
                        s <= review.rating
                          ? 'fill-[#FF7622] text-[#FF7622]'
                          : 'fill-muted text-muted'
                      }
                    />
                  ))}
                </div>
                <span className="text-[11px] text-muted-foreground">{formatDate(review.createdAt)}</span>
              </div>
            </div>
          </div>
          {review.comment && <p className="text-sm text-muted-foreground">{review.comment}</p>}
        </div>
      ))}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="rounded-full border border-border px-4 py-1.5 text-xs font-bold text-foreground disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-xs font-semibold text-muted-foreground">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="rounded-full border border-border px-4 py-1.5 text-xs font-bold text-foreground disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

function MenuSkeleton() {
  return (
    <div aria-label="Loading menu" role="status" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => <div key={index} className="aspect-[4/5] rounded-[20px] bg-muted motion-safe:animate-pulse" />)}
    </div>
  );
}

export default function ShopInteriorPage({ slug }: { slug: string }) {
  const { cartCount } = useCart();
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const reviewsRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const shopQuery = useQuery({
    queryKey: ['customer-shop-detail', slug],
    queryFn: () => shopApi.getShopBySlug(slug),
    staleTime: 5 * 60 * 1000,
  });
  const shop = shopQuery.data;
  const shopId = shop?.id;
  const menuQuery = useQuery({
    queryKey: ['customer-shop-menu-listing', shopId],
    queryFn: ({ signal }) => shopApi.getShopMenuListing(shopId!, signal),
    enabled: Boolean(shopId),
    staleTime: 5 * 60 * 1000,
  });
  const categories = useMemo(() => (menuQuery.data?.categories ?? []).filter(category => category.menuItems.length), [menuQuery.data]);
  const deals = menuQuery.data?.deals ?? [];
  const hasOnePizzaCategory = categories.filter(category => categoryIcon(category.name) === Pizza).length === 1;
  const filters: Filter[] = [
    { key: 'all', name: 'All', icon: LayoutGrid },
    { key: 'deals', name: 'Deals', icon: Tag },
    ...categories.map(category => {
      const icon = categoryIcon(category.name);
      return {
        key: 'category-' + category.id,
        name: icon === Pizza && hasOnePizzaCategory ? 'Pizza' : categoryLabel(category.name),
        icon,
        category,
      };
    }),
    { key: 'popular', name: 'Popular', icon: Flame },
  ];
  const active = filters.find(item => item.key === filter) ?? filters[0];
  const query = search.trim().toLowerCase();
  const matches = (value: string | null | undefined) => value?.toLowerCase().includes(query);
  const visibleCategories = active.category ? [active.category] : categories;
  const groups = (active.key === 'deals' ? [] : visibleCategories).map(category => ({
    ...category,
    menuItems: category.menuItems.filter(item => (
      (active.key !== 'popular' || item.isPopular || item.itemBadge === 'bestseller' || item.itemBadge === 'featured') &&
      (!query || matches(category.name) || matches(item.name) || matches(item.nameUr) || matches(item.description))
    )),
  })).filter(category => category.menuItems.length);
  const visibleDeals = active.key === 'deals' || (active.key === 'all' && query)
    ? deals.filter(deal => !query || matches(deal.title) || matches(deal.description) || deal.items.some(item => matches(item.menuItem.name)))
    : [];

  function chooseFilter(key: string) {
    setFilter(key);
    if (railRef.current && contentRef.current && contentRef.current.getBoundingClientRect().top < railRef.current.getBoundingClientRect().bottom) {
      contentRef.current.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'instant' : 'smooth' });
    }
  }

  function openReviews() {
    setReviewsOpen(true);
    reviewsRef.current?.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'instant' : 'smooth' });
  }

  if (shopQuery.isPending) {
    return <main className="mx-auto min-h-screen max-w-6xl space-y-5 px-4 pt-6 sm:px-7"><div className="aspect-[2.15] rounded-[24px] bg-muted motion-safe:animate-pulse sm:aspect-[3.3]" /><MenuSkeleton /></main>;
  }

  if (!shop) {
    return (
      <main className="grid min-h-[70dvh] place-content-center justify-items-center gap-4 px-4 text-center">
        <AlertCircle className="text-destructive" aria-hidden="true" />
        <h1 className="text-lg font-bold">Couldn’t load the restaurant</h1>
        <button type="button" onClick={() => void shopQuery.refetch()} className="rounded-full bg-muted px-5 py-2 font-semibold">Try again</button>
        <Link href="/" className="text-sm font-semibold text-muted-foreground">Back to restaurants</Link>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="hidden lg:block"><CustomerNavbar showShopSearch={false} /></div>
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 pt-3 sm:px-7 lg:hidden">
        <Link href="/" aria-label="Back to restaurants" className="grid size-11 place-items-center rounded-full bg-muted text-foreground"><ArrowLeft size={18} aria-hidden="true" /></Link>
        <Link href="/cart" aria-label={cartCount ? 'Cart, ' + cartCount + ' items' : 'Cart'} className="relative grid size-11 place-items-center rounded-full bg-[#181c2e] text-white">
          <ShoppingBag size={19} aria-hidden="true" />
          {cartCount > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-[#181c2e]">{cartCount > 99 ? '99+' : cartCount}</span>}
        </Link>
      </header>

      <ShopOverview shop={shop} slug={slug} onReviews={openReviews} />

      <main className="pb-32 lg:pb-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-7">
          <div role="search" aria-label="Restaurant menu search" className="flex min-h-[50px] items-center gap-3 rounded-[15px] bg-input px-4 text-muted-foreground focus-within:ring-2 focus-within:ring-primary/60">
            <Search size={18} aria-hidden="true" />
            <input ref={searchRef} type="search" aria-label="Search menu" value={search} onChange={event => {
              if (!search.trim() && event.target.value.trim()) setFilter('all');
              setSearch(event.target.value);
            }} placeholder="Search dishes or deals"
              className="min-w-0 flex-1 bg-transparent py-3 text-[15px] text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden" />
            {search && <button type="button" aria-label="Clear menu search" onClick={() => { setSearch(''); searchRef.current?.focus(); }} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-card"><X size={15} /></button>}
          </div>
        </div>

        <div ref={railRef} className="sticky top-0 z-30 mt-3 border-b border-border/65 bg-background/95 backdrop-blur lg:top-16">
          <nav aria-label="Menu categories" className="mx-auto flex max-w-6xl gap-2.5 overflow-x-auto overscroll-x-contain px-4 py-3 sm:px-7 scrollbar-hide">
            {filters.map(({ key, name, icon: Icon, category }) => {
              const dish = category?.menuItems.find(item => item.image?.src || item.imageUrl);
              const image = category?.image?.src ? category.image : category?.imageUrl ? undefined : dish?.image;
              const imageUrl = category?.imageUrl || dish?.imageUrl;
              const selected = active.key === key;
              return (
                <button type="button" key={key} aria-pressed={selected} aria-controls="shop-menu-content" onClick={() => chooseFilter(key)}
                  className={cn('flex min-h-[50px] shrink-0 items-center gap-2 rounded-full border py-1 pl-1 pr-3.5 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-primary motion-safe:active:scale-[0.98]',
                    selected ? 'border-transparent bg-secondary text-secondary-foreground' : 'border-border bg-card text-foreground hover:border-primary/55')}>
                  <span className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-foreground">
                    {image?.src || imageUrl ? <AppImage image={image} alternate={imageUrl} alt="" fill fit={Icon === CupSoda ? 'contain' : 'cover'} sizes="36px" /> : <Icon aria-hidden={true} className={cn('size-[18px]', key === 'deals' || key === 'popular' ? 'text-[#b54608] dark:text-primary' : 'text-foreground')} />}
                  </span>
                  <span className="max-w-[10rem] truncate">{name}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div ref={contentRef} id="shop-menu-content" className="mx-auto scroll-mt-[77px] max-w-6xl space-y-8 px-4 pt-5 sm:px-7 lg:scroll-mt-[140px]">
          {menuQuery.isPending ? <MenuSkeleton /> : menuQuery.isError && !menuQuery.data ? (
            <div role="alert" className="rounded-[20px] bg-muted p-5 text-center">
              <p className="font-bold">Couldn’t load the menu</p>
              <button type="button" onClick={() => void menuQuery.refetch()} className="mt-2 text-sm font-bold underline">Retry menu</button>
            </div>
          ) : (
            <motion.div key={active.key} initial={reduceMotion ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.18 }} className="space-y-8">
              {(active.key === 'deals' || visibleDeals.length > 0) && (
                <section aria-labelledby="deals-title">
                  <h2 id="deals-title" className="mb-3 flex items-center gap-2 text-xl font-extrabold"><Tag size={19} className="text-primary" aria-hidden="true" />Deals &amp; Combos</h2>
                  {visibleDeals.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{visibleDeals.map(deal => <DealCard key={deal.id} deal={deal} shopId={shop.id} />)}</div>
                    : <p className="rounded-[18px] bg-muted p-5 text-sm text-muted-foreground">{query ? 'No deals match your search.' : 'No deals available right now.'}</p>}
                </section>
              )}
              {groups.map(category => {
                const name = categoryLabel(category.name);
                const Icon = categoryIcon(name);
                const drinks = Icon === CupSoda;
                return (
                  <section key={category.id} aria-labelledby={'menu-' + category.id}>
                    <h2 id={'menu-' + category.id} className="mb-3 flex items-center gap-2.5 text-xl font-extrabold leading-tight">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-tertiary text-tertiary-foreground"><Icon aria-hidden={true} className="size-4" /></span>{name}
                    </h2>
                    <div className={drinks ? 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3' : 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4'}>
                      {category.menuItems.map(item => <MenuDish item={item} key={item.id} slug={slug} shopId={shop.id} drinks={drinks} />)}
                    </div>
                  </section>
                );
              })}
              {active.key !== 'deals' && !groups.length && !visibleDeals.length && <p className="rounded-[18px] bg-muted p-5 text-sm text-muted-foreground">{query ? 'No dishes match your search.' : active.key === 'popular' ? 'No popular dishes listed yet.' : 'No menu items available right now.'}</p>}
            </motion.div>
          )}

          <section ref={reviewsRef} className="scroll-mt-[85px] border-t border-border pt-3 lg:scroll-mt-[150px]">
            <button type="button" aria-expanded={reviewsOpen} aria-controls="restaurant-reviews" onClick={() => setReviewsOpen(open => !open)}
              className="flex min-h-12 w-full items-center justify-between rounded-xl px-1 text-left text-lg font-extrabold transition-colors hover:bg-muted">
              <span className="inline-flex items-center gap-2"><Star size={17} className="text-primary" aria-hidden="true" />Reviews{shop.totalReviews > 0 && <span className="text-sm font-medium text-muted-foreground">({shop.totalReviews})</span>}</span>
              <ChevronDown size={18} aria-hidden="true" className={cn('motion-safe:transition-transform', reviewsOpen && 'rotate-180')} />
            </button>
            <div id="restaurant-reviews" hidden={!reviewsOpen} className="pt-2">
              {reviewsOpen && (shop.totalReviews > 0 ? <ReviewsList shopId={shop.id} /> : <p className="px-1 pb-2 text-sm text-muted-foreground">No reviews yet.</p>)}
            </div>
          </section>
        </div>
      </main>

      <div className="hidden lg:block"><CustomerFooter /></div>
      <MobileBottomNav />
    </div>
  );
}
