'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Star,
  Clock,
  Truck,
  Plus,
  UtensilsCrossed,
  ShoppingCart,
  Tag,
  Flame,
  ChefHat,
  Salad,
  Coffee,
  Beef,
  Pizza,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { shopApi, type Banner, type MenuCategory, type MenuItemData, type DealData } from '@/features/shops/api/shopApi';
import { useCart } from '@/src/providers/CartContext';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import CustomerFooter from '@/src/layouts/CustomerFooter';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';
import { cn, formatCurrency } from '@/lib/utils';
import DealCard from './DealCard';
import ShopRatingDisplay from '@/features/feedback/components/ShopRatingDisplay';
import { reviewApi } from '@/features/feedback/api/reviewApi';
import ShareMenu from '@/src/components/ShareMenu';

const CATEGORY_GRADIENTS: Record<string, string> = {
  pizza: 'from-red-500 to-orange-500',
  burger: 'from-amber-600 to-yellow-500',
  shawarma: 'from-emerald-600 to-teal-500',
  wrap: 'from-green-600 to-emerald-500',
  drink: 'from-sky-500 to-blue-600',
  dessert: 'from-pink-500 to-rose-500',
  deal: 'from-purple-600 to-indigo-500',
  fries: 'from-yellow-500 to-amber-600',
  chicken: 'from-orange-500 to-red-500',
  pasta: 'from-rose-500 to-pink-600',
  rice: 'from-teal-500 to-cyan-600',
  salad: 'from-lime-500 to-green-600',
};

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  pizza: Pizza,
  burger: Beef,
  shawarma: ChefHat,
  wrap: ChefHat,
  drink: Coffee,
  dessert: Coffee,
  fries: Salad,
  chicken: Flame,
  pasta: UtensilsCrossed,
  rice: UtensilsCrossed,
  salad: Salad,
};

function getCategoryStyle(name: string) {
  const key = name.toLowerCase();
  for (const [kw, grad] of Object.entries(CATEGORY_GRADIENTS)) {
    if (key.includes(kw)) return grad;
  }
  return 'from-primary/80 to-primary';
}

function getCategoryIcon(name: string) {
  const key = name.toLowerCase();
  for (const [kw, icon] of Object.entries(CATEGORY_ICONS)) {
    if (key.includes(kw)) return icon;
  }
  return ChefHat;
}

function buildBannerHref(slug: string, banner: Banner) {
  if (banner.linkType === 'menu_item' && banner.linkId) {
    return `/shop/${slug}/item/${banner.linkId}`;
  }
  return null;
}

function getItemPrice(item: MenuItemData) {
  const variantPrices = item.variants.map((v) => Number(v.sellingPrice));
  const base = Number(item.sellingPrice ?? 0);
  return variantPrices.length > 0 ? Math.min(...variantPrices) : base;
}

function HeroBanner({
  banners,
  slug,
}: {
  banners: Banner[];
  slug: string;
}) {
  const [active, setActive] = useState(0);
  const [direction, setDirection] = useState(1);

  const next = useCallback(() => {
    setDirection(1);
    setActive((cur) => (cur + 1) % banners.length);
  }, [banners.length]);

  const prev = useCallback(() => {
    setDirection(-1);
    setActive((cur) => (cur - 1 + banners.length) % banners.length);
  }, [banners.length]);

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = window.setInterval(next, 4500);
    return () => window.clearInterval(timer);
  }, [banners.length, next]);

  if (banners.length === 0) return null;

  const banner = banners[active];
  const href = buildBannerHref(slug, banner);
  const bannerPrice =
    typeof banner.price === 'number' && banner.price > 0
      ? formatCurrency(banner.price)
      : null;
  const ctaLabel = bannerPrice ? `Order Now · ${bannerPrice}` : 'Claim Offer';

  const variants = {
    enter: (dir: number) => ({ x: dir > 0 ? 300 : -300, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (dir: number) => ({ x: dir > 0 ? -300 : 300, opacity: 0 }),
  };

  return (
    <div className="relative w-full overflow-hidden bg-gradient-to-b from-muted/30 to-background">
      <div className="mx-auto max-w-7xl px-4 md:px-10 py-4 md:py-6">
        <div className="relative w-full h-[200px] sm:h-[260px] md:h-[320px] rounded-2xl md:rounded-3xl overflow-hidden shadow-lg group">
          <AnimatePresence initial={false} custom={direction} mode="wait">
            <motion.div
              key={banner.id}
              custom={direction}
              variants={variants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="absolute inset-0"
            >
              <Image
                src={banner.imageUrl}
                alt={banner.title}
                fill
                sizes="(max-width: 1280px) 100vw, 1280px"
                className="object-cover"
                priority
              />
            </motion.div>
          </AnimatePresence>

          <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/50 to-transparent" />

          <div className="absolute inset-0 z-10 flex items-center px-6 md:px-12">
            <div className="max-w-lg">
              {banner.subtitle && (
                <span className="inline-block bg-white/20 backdrop-blur-md text-white text-[11px] md:text-[13px] font-bold px-3 py-1 rounded-full mb-3 border border-white/10">
                  {banner.subtitle}
                </span>
              )}
              <h2 className="text-2xl md:text-4xl lg:text-5xl font-extrabold text-white leading-tight mb-2 drop-shadow-sm">
                {banner.title}
              </h2>
              {banner.description && (
                <p className="text-sm md:text-base text-white/80 mb-4 line-clamp-2 max-w-md">
                  {banner.description}
                </p>
              )}
              {href && (
                <Link
                  href={href}
                  className="inline-flex items-center gap-2 bg-white text-foreground font-bold text-sm px-5 py-2.5 rounded-xl hover:bg-white/90 transition-all shadow-lg active:scale-95"
                >
                  {ctaLabel} <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>

          {banners.length > 1 && (
            <>
              <button
                onClick={prev}
                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/40 backdrop-blur-sm text-white flex items-center justify-center hover:bg-black/60 transition-all opacity-0 group-hover:opacity-100"
                aria-label="Previous banner"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                onClick={next}
                className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/40 backdrop-blur-sm text-white flex items-center justify-center hover:bg-black/60 transition-all opacity-0 group-hover:opacity-100"
                aria-label="Next banner"
              >
                <ChevronRight className="h-5 w-5" />
              </button>

              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 z-10">
                {banners.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => { setDirection(idx > active ? 1 : -1); setActive(idx); }}
                    className={cn(
                      'rounded-full transition-all',
                      idx === active
                        ? 'w-8 h-2 bg-white shadow-md'
                        : 'w-2 h-2 bg-white/50 hover:bg-white/70'
                    )}
                    aria-label={`Slide ${idx + 1}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function PopularItemCard({
  item,
  slug,
  shopId,
}: {
  item: MenuItemData;
  slug: string;
  shopId: string;
}) {
  const price = getItemPrice(item);
  const hasVariants = item.variants.length > 1;
  const { addItem } = useCart();
  const router = useRouter();

  // Quick "+" must not guess a variant. Items with multiple variants require a
  // size choice, so route to the detail page; single-variant items quick-add
  // that one variant directly.
  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    if (hasVariants) {
      router.push(`/shop/${slug}/item/${item.id}`);
      return;
    }
    addItem({ shopId, menuItemId: item.id, variantId: item.variants[0]?.id, quantity: 1 });
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-2xl overflow-hidden border border-border/50 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300 group"
    >
      <Link href={`/shop/${slug}/item/${item.id}`} className="flex flex-col">
        <div className="relative h-44 overflow-hidden bg-muted/20">
          {item.imageUrl ? (
            <Image
              src={item.imageUrl}
              alt={item.name}
              fill
              className="object-cover group-hover:scale-110 transition-transform duration-500"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <UtensilsCrossed className="h-10 w-10 text-muted-foreground/20" />
            </div>
          )}
          {item.itemBadge === 'bestseller' && (
            <div className="absolute top-3 left-3 bg-orange-500/90 text-white text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1 shadow-lg backdrop-blur-sm">
              <Flame className="h-3 w-3" /> Bestseller
            </div>
          )}
          {item.itemBadge === 'featured' && (
            <div className="absolute top-3 left-3 bg-primary/90 text-primary-foreground text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1 shadow-lg backdrop-blur-sm">
              <Star className="h-3 w-3 fill-current" /> Featured
            </div>
          )}
          {item.isVegetarian && (
            <div className="absolute top-3 right-3 bg-green-500/90 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-lg backdrop-blur-sm">
              Veg
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/30 to-transparent" />
        </div>
        <div className="p-4">
          <h4 className="text-sm font-bold text-foreground mb-1">{item.name}</h4>
          <p className="text-xs text-muted-foreground line-clamp-2 mb-3 min-h-[2rem]">
            {item.description || 'Freshly prepared to order'}
          </p>
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-primary">
              {hasVariants ? 'From ' : ''}{formatCurrency(price)}
            </span>
            <button
              type="button"
              onClick={handleQuickAdd}
              className="w-9 h-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center hover:bg-primary/90 active:scale-90 transition-all shadow-sm shadow-primary/20"
              aria-label={hasVariants ? 'Choose size' : 'Add to order'}
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      </Link>
    </motion.article>
  );
}

function MenuItemCard({
  item,
  slug,
  shopId,
}: {
  item: MenuItemData;
  slug: string;
  shopId: string;
}) {
  const price = getItemPrice(item);
  const hasVariants = item.variants.length > 1;
  const { addItem } = useCart();
  const router = useRouter();

  // See PopularItemCard: multi-variant items route to detail to pick a size.
  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    if (hasVariants) {
      router.push(`/shop/${slug}/item/${item.id}`);
      return;
    }
    addItem({ shopId, menuItemId: item.id, variantId: item.variants[0]?.id, quantity: 1 });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl border border-border/40 hover:border-primary/30 hover:shadow-md transition-all duration-200 overflow-hidden group"
    >
      <Link href={`/shop/${slug}/item/${item.id}`} className="flex gap-3 p-3">
        <div className="relative w-20 h-20 md:w-24 md:h-24 rounded-lg overflow-hidden flex-shrink-0 bg-muted/20">
          {item.imageUrl ? (
            <Image
              src={item.imageUrl}
              alt={item.name}
              fill
              className="object-cover group-hover:scale-110 transition-transform duration-300"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <UtensilsCrossed className="h-6 w-6 text-muted-foreground/20" />
            </div>
          )}
          {item.isVegetarian && (
            <div className="absolute top-1 left-1 bg-green-500/90 text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full">
              Veg
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0 py-0.5">
          <div className="flex items-start justify-between gap-2">
            <h4 className="text-sm font-bold text-foreground truncate">{item.name}</h4>
            {item.itemBadge && (
              <span className={cn(
                "text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0",
                item.itemBadge === 'bestseller' && "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
                item.itemBadge === 'new' && "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
                item.itemBadge === 'featured' && "bg-primary/10 text-primary",
              )}>
                {item.itemBadge === 'bestseller' ? 'Bestseller' : item.itemBadge === 'featured' ? 'Featured' : 'New'}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
            {item.description || 'Freshly prepared'}
          </p>
          <div className="flex items-center justify-between mt-2">
            <span className="text-sm font-bold text-primary">
              {hasVariants ? 'From ' : ''}{formatCurrency(price)}
            </span>
            <button
              type="button"
              onClick={handleQuickAdd}
              className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center hover:bg-primary hover:text-primary-foreground active:scale-90 transition-all"
              aria-label={hasVariants ? 'Choose size' : 'Add to order'}
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

function PageSkeleton() {
  return (
    <div className="min-h-screen bg-background">
      <div className="h-14 border-b border-border/40 bg-card" />
      <div className="mx-auto max-w-7xl px-4 py-6 md:px-10 space-y-6">
        <div className="h-[200px] sm:h-[260px] md:h-[320px] animate-pulse rounded-2xl md:rounded-3xl bg-muted/60" />
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="w-24 h-28 animate-pulse rounded-xl bg-muted/60 shrink-0" />
          ))}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-48 animate-pulse rounded-xl bg-muted/60" />
          ))}
        </div>
      </div>
    </div>
  );
}

function ReviewsList({ shopId }: { shopId: string }) {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useQuery({
    queryKey: ['shop-reviews', shopId, page],
    queryFn: () => reviewApi.getShopReviews(shopId, page, 5),
    enabled: !!shopId,
  });

  const reviews = data?.reviews ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 5);

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-xl bg-muted/60" />
        ))}
      </div>
    );
  }

  if (reviews.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl bg-card border border-border/40 p-6 text-center">
        <Star className="h-8 w-8 text-muted-foreground/30" />
        <p className="text-sm font-semibold text-muted-foreground">No reviews yet</p>
        <p className="text-xs text-muted-foreground/60">Be the first to review this shop</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {reviews.map((review) => (
        <div key={review.id} className="rounded-xl bg-card border border-border/40 p-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              {review.customer?.profile?.fullName?.charAt(0)?.toUpperCase() ?? 'A'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">
                {review.customer?.profile?.fullName ?? 'Anonymous'}
              </p>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      size={12}
                      className={s <= review.rating ? 'fill-yellow-500 text-yellow-500' : 'fill-neutral-200 text-neutral-200 dark:fill-neutral-700 dark:text-neutral-700'}
                    />
                  ))}
                </div>
                <span className="text-[10px] text-muted-foreground">{formatDate(review.createdAt)}</span>
              </div>
            </div>
          </div>
          {review.comment && (
            <p className="text-sm text-muted-foreground">{review.comment}</p>
          )}
        </div>
      ))}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="rounded-lg border border-border/40 px-3 py-1.5 text-xs font-medium text-foreground disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-xs text-muted-foreground">
            {page} / {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="rounded-lg border border-border/40 px-3 py-1.5 text-xs font-medium text-foreground disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return d.toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function ShopInteriorPage({ slug }: { slug: string }) {
  const { cartCount, cartTotal } = useCart();
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>('all');
  const swiperRef = useRef<HTMLDivElement>(null);
  const catChipsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!activeCategory || !swiperRef.current) return;
    const container = swiperRef.current;
    const activeEl = container.querySelector(`[data-category-id="${activeCategory}"]`) as HTMLElement;
    if (activeEl) {
      const containerRect = container.getBoundingClientRect();
      const activeRect = activeEl.getBoundingClientRect();
      const scrollLeft = activeEl.offsetLeft - (containerRect.width / 2) + (activeRect.width / 2);
      container.scrollTo({ left: scrollLeft, behavior: 'smooth' });
    }
  }, [activeCategory]);

  const shopQuery = useQuery({
    queryKey: ['customer-shop-detail', slug],
    queryFn: () => shopApi.getShopBySlug(slug),
    staleTime: 1000 * 60 * 5,
  });

  const shop = shopQuery.data;

  const ratingStatsQuery = useQuery({
    queryKey: ['shop-rating-stats', shop?.id],
    queryFn: () => reviewApi.getShopRatingStats(shop!.id),
    enabled: !!shop?.id,
    staleTime: 1000 * 60 * 2,
  });

  const ratingStats = ratingStatsQuery.data;
  const shopId = shop?.id;

  const menuQuery = useQuery({
    queryKey: ['customer-shop-menu', shopId],
    queryFn: () => shopApi.getShopMenu(shopId!),
    enabled: !!shopId,
    staleTime: 1000 * 60 * 5,
  });

  const bannerQuery = useQuery({
    queryKey: ['customer-shop-banners', shopId],
    queryFn: () => shopApi.getShopBanners(shopId!),
    enabled: !!shopId,
    staleTime: 1000 * 60 * 5,
  });

  const menuData = menuQuery.data;
  const categories = useMemo<MenuCategory[]>(
    () =>
      (Array.isArray(menuData?.categories) ? menuData.categories : [])
        .filter((c) => c.menuItems.length > 0)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [menuData],
  );

  const deals = useMemo<DealData[]>(
    () => (menuData?.deals ?? []),
    [menuData],
  );

  const banners = useMemo<Banner[]>(() => {
    const rawBanners = bannerQuery.data;
    const fetchedBanners = (Array.isArray(rawBanners) ? rawBanners : [])
      .slice()
      .sort((a, b) => b.priority - a.priority);

    if (fetchedBanners.length === 0 && shop) {
      return [{
        id: 'fallback-banner',
        shopId: shop.id,
        title: `Welcome to ${shop.shopName}`,
        subtitle: 'Featured',
        description: shop.description || shop.cuisineType || 'Explore our delicious offerings and order your favorites today.',
        imageUrl: shop.bannerUrl || 'https://images.unsplash.com/photo-1513104890138-7c749659a591?q=80&w=2000&auto=format&fit=crop',
        priority: 1,
        linkType: 'none',
        linkId: null,
        externalUrl: null,
        hasCountdown: false,
        countdownEnd: null,
        price: null,
      }];
    }

    return fetchedBanners;
  }, [bannerQuery.data, shop]);

  const allItems = useMemo(() => categories.flatMap(c => c.menuItems), [categories]);
  const popularItems = useMemo(() => allItems.filter(item => item.isPopular).slice(0, 4), [allItems]);

  const filteredCategories = useMemo(() => {
    if (selectedCategory === 'all') return categories;
    return categories.filter(c => c.id === selectedCategory);
  }, [categories, selectedCategory]);

  const isLoading = shopQuery.isLoading || menuQuery.isLoading || bannerQuery.isLoading;
  const hasError = shopQuery.isError || menuQuery.isError || bannerQuery.isError;

  useEffect(() => {
    const handleScroll = () => {
      const sections = categories.map(c => document.getElementById(`cat-${c.id}`));
      let currentActive = null;

      for (let i = sections.length - 1; i >= 0; i--) {
        const section = sections[i];
        if (section) {
          const rect = section.getBoundingClientRect();
          if (rect.top <= 160) {
            currentActive = categories[i].id;
            break;
          }
        }
      }

      if (!currentActive && popularItems.length > 0) {
        const popSection = document.getElementById('popular');
        if (popSection && popSection.getBoundingClientRect().top <= 160) {
          currentActive = 'popular';
        }
      }

      setActiveCategory(currentActive || (popularItems.length > 0 ? 'popular' : categories[0]?.id));
    };

    window.addEventListener('scroll', handleScroll);
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [categories, popularItems]);

  const scrollToCategory = useCallback((catId: string) => {
    // 'popular' is a scroll target, not a filter — reset to show all categories
    setSelectedCategory(catId === 'popular' ? 'all' : catId);
    const el = document.getElementById(catId === 'popular' ? 'popular' : `cat-${catId}`);
    if (el) {
      const offset = 130;
      const bodyRect = document.body.getBoundingClientRect().top;
      const elementRect = el.getBoundingClientRect().top;
      const elementPosition = elementRect - bodyRect;
      window.scrollTo({ top: elementPosition - offset, behavior: 'smooth' });
    }
  }, []);

  if (isLoading) return <PageSkeleton />;

  if (hasError || !shop) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4">
        <AlertCircle className="h-10 w-10 text-destructive" />
        <p className="text-base font-semibold text-foreground">Failed to load shop</p>
        <Link
          href="/"
          className="flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          Return Home
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col ">
      <CustomerNavbar />

      {/* Hero Banner Auto-Carousel */}
      <HeroBanner banners={banners} slug={slug} />

      {/* Shop Info Bar */}
      <div className="mx-auto w-full max-w-7xl px-4 md:px-10 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card border border-border/40 px-5 py-4 shadow-sm">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 shrink-0 text-primary" />
            <span className="font-medium">{shop.city || 'Local Area'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <ShopRatingDisplay avgRating={shop.avgRating} totalReviews={shop.totalReviews} />
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/50 px-3 py-1.5 rounded-full font-medium">
              <Clock className="h-3.5 w-3.5" />
              {shop.settings?.avgPrepTimeMins ? `${shop.settings.avgPrepTimeMins}-${shop.settings.avgPrepTimeMins + 10} min` : '20-30 min'}
            </div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-1.5 rounded-full">
              <Truck className="h-3.5 w-3.5" /> Free
            </div>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-end">
          <ShareMenu shopSlug={slug} shopName={shop.shopName} />
        </div>
      </div>

      {/* Category Chips - Horizontal Scroll */}
      <div className="mx-auto w-full max-w-7xl px-4 md:px-10 pb-2">
        <div
          ref={catChipsRef}
          className="flex gap-2 overflow-x-auto scrollbar-none py-2 -mx-4 px-4 md:mx-0 md:px-0"
        >
          <button
            onClick={() => scrollToCategory('popular')}
            className={cn(
              'flex flex-col items-center gap-1.5 shrink-0 px-4 py-3 rounded-xl transition-all duration-200 min-w-[80px]',
              selectedCategory === 'all'
                ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20'
                : 'bg-card border border-border/40 text-muted-foreground hover:border-primary/30 hover:text-foreground'
            )}
          >
            <Flame className="h-5 w-5" />
            <span className="text-[10px] font-bold whitespace-nowrap">Popular</span>
          </button>
          {categories.map((cat) => {
            const CatIcon = getCategoryIcon(cat.name);
            const gradient = getCategoryStyle(cat.name);
            return (
              <button
                key={cat.id}
                onClick={() => scrollToCategory(cat.id)}
                className={cn(
                  'flex flex-col items-center gap-1.5 shrink-0 px-4 py-3 rounded-xl transition-all duration-200 min-w-[80px]',
                  selectedCategory === cat.id
                    ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20'
                    : 'bg-card border border-border/40 text-muted-foreground hover:border-primary/30 hover:text-foreground'
                )}
              >
                <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center text-white', `bg-gradient-to-br ${gradient}`)}>
                  <CatIcon className="h-4 w-4" />
                </div>
                <span className="text-[10px] font-bold whitespace-nowrap">{cat.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile Sticky Category Swiper (hidden, replaced by chips above) */}
      <div
        ref={swiperRef}
        className="sticky top-14 z-30 bg-background/95 backdrop-blur-md border-b border-border/40 py-2.5 px-4 md:hidden overflow-x-auto scrollbar-none flex gap-2 shadow-sm hidden"
      >
        {popularItems.length > 0 && (
          <a
            href="#popular"
            data-category-id="popular"
            onClick={(e) => { e.preventDefault(); scrollToCategory('popular'); }}
            className={cn(
              "inline-block px-4 py-2 rounded-full text-[13px] font-bold transition-all shrink-0 select-none",
              activeCategory === 'popular'
                ? "bg-primary text-primary-foreground shadow-sm shadow-primary/25"
                : "bg-muted/60 text-muted-foreground hover:bg-muted/80"
            )}
          >
            Popular
          </a>
        )}
        {categories.map((cat) => (
          <a
            key={cat.id}
            href={`#cat-${cat.id}`}
            data-category-id={cat.id}
            onClick={(e) => { e.preventDefault(); scrollToCategory(cat.id); }}
            className={cn(
              "inline-block px-4 py-2 rounded-full text-[13px] font-bold transition-all shrink-0 select-none",
              activeCategory === cat.id
                ? "bg-primary text-primary-foreground shadow-sm shadow-primary/25"
                : "bg-muted/60 text-muted-foreground hover:bg-muted/80"
            )}
          >
            {cat.name}
          </a>
        ))}
      </div>

      {/* Main Content */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 md:px-10 pb-32 pt-4">
        {/* Popular Section */}
        {popularItems.length > 0 && (
          <section id="popular" className="scroll-mt-32 mb-10">
            <div className="flex items-center gap-3 mb-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-100 dark:bg-orange-900/30">
                <Flame className="h-5 w-5 text-orange-600 dark:text-orange-400" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-foreground">Popular Now</h3>
                <p className="text-xs text-muted-foreground">Most ordered items</p>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {popularItems.map((item) => (
                <PopularItemCard key={item.id} item={item} slug={slug} shopId={shopId!} />
              ))}
            </div>
          </section>
        )}

        {/* Deals Section */}
        {deals.length > 0 && (
          <section id="deals" className="scroll-mt-32 mb-10">
            <div className="flex items-center gap-3 mb-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-100 dark:bg-purple-900/30">
                <Tag className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-foreground">Deals & Combos</h3>
                <p className="text-xs text-muted-foreground">Save more with combos</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {deals.map((deal) => (
                <DealCard key={deal.id} deal={deal} shopId={shopId!} />
              ))}
            </div>
          </section>
        )}

        {/* Reviews Section */}
        <section id="reviews" className="scroll-mt-32 mb-10">
          <div className="flex items-center gap-3 mb-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-yellow-100 dark:bg-yellow-900/30">
              <Star className="h-5 w-5 text-yellow-600 dark:text-yellow-400 fill-current" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-foreground">Reviews & Ratings</h3>
              <p className="text-xs text-muted-foreground">What customers are saying</p>
            </div>
          </div>

          {ratingStats && ratingStats.total > 0 && (
            <div className="flex flex-col sm:flex-row items-stretch gap-5 rounded-2xl bg-card border border-border/40 p-5 mb-4">
              {/* Average score */}
              <div className="flex flex-row sm:flex-col items-center justify-center gap-2 sm:gap-1 sm:border-r border-border/40 sm:pr-6 sm:min-w-[120px]">
                <span className="text-4xl font-extrabold leading-none text-foreground">{ratingStats.average.toFixed(1)}</span>
                <div className="flex flex-col sm:items-center gap-1">
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`h-4 w-4 ${s <= Math.round(ratingStats.average) ? 'fill-yellow-500 text-yellow-500' : 'fill-neutral-200 text-neutral-200 dark:fill-neutral-700 dark:text-neutral-700'}`}
                      />
                    ))}
                  </div>
                  <span className="text-xs text-muted-foreground">{ratingStats.total} review{ratingStats.total !== 1 ? 's' : ''}</span>
                </div>
              </div>

              {/* Distribution bars */}
              <div className="flex-1 flex flex-col justify-center gap-1.5">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = ratingStats.distribution[star] ?? 0;
                  const pct = ratingStats.total > 0 ? (count / ratingStats.total) * 100 : 0;
                  return (
                    <div key={star} className="flex items-center gap-2">
                      <span className="flex w-6 items-center justify-end gap-0.5 text-xs font-semibold text-muted-foreground">
                        {star}
                        <Star className="h-3 w-3 fill-yellow-500 text-yellow-500" />
                      </span>
                      <div className="flex-1 h-2 rounded-full bg-muted/60 overflow-hidden">
                        <div className="h-full rounded-full bg-yellow-500 transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-6 text-right text-xs tabular-nums text-muted-foreground">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <ReviewsList shopId={shop.id} />
        </section>

        {/* Category Sections */}
        {categories.map((cat) => {
          const CatIcon = getCategoryIcon(cat.name);
          const gradient = getCategoryStyle(cat.name);
          return (
            <section key={cat.id} id={`cat-${cat.id}`} className="scroll-mt-32 mb-10">
              <div className="flex items-center gap-3 mb-5">
                <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center text-white', `bg-gradient-to-br ${gradient}`)}>
                  <CatIcon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-foreground">{cat.name}</h3>
                  {cat.description && (
                    <p className="text-xs text-muted-foreground">{cat.description}</p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {cat.menuItems
                  .slice()
                  .sort((a, b) => (b.displayPriority ?? 0) - (a.displayPriority ?? 0))
                  .map((item) => (
                    <MenuItemCard key={item.id} item={item} slug={slug} shopId={shopId!} />
                  ))}
              </div>
            </section>
          );
        })}
      </main>

      {/* Mobile Cart Floating Bar */}
      <AnimatePresence>
        {cartCount > 0 && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', damping: 24, stiffness: 280 }}
            className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 md:hidden"
          >
            <Link
              href="/cart"
              className="flex w-full max-w-md items-center justify-between rounded-2xl border border-white/10 bg-foreground p-4 text-background shadow-[0_8px_32px_rgba(0,0,0,0.25)] backdrop-blur-xl transition active:scale-[0.98]"
            >
              <div>
                <p className="text-[11px] font-semibold text-muted-foreground/80">
                  {cartCount} item{cartCount !== 1 ? 's' : ''}
                </p>
                <p className="text-[18px] font-bold text-background">
                  {formatCurrency(cartTotal)}
                </p>
              </div>
              <span className="flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-[13px] font-bold text-primary-foreground shadow-lg shadow-primary/30">
                <ShoppingCart className="h-4.5 w-4.5" />
                View Cart
              </span>
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      <CustomerFooter />
      <MobileBottomNav />
    </div>
  );
}
