'use client';

import Link from 'next/link';
import { AppImage, type ImageData } from '@/src/components/media/AppImage';
import { motion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { shopApi } from '@/features/shops/api/shopApi';
import { useAuthModal } from '@/src/providers/AuthModalProvider';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { useLocation } from '@/src/providers/LocationContext';
import { getShopDeliveryMetrics } from '@/src/lib/locationMath';
import { UiIcon } from '@/src/components/icons/UiIcon';
import { toast } from 'react-hot-toast';
import { formatCurrency } from '@/lib/utils';

// ─── Types ────────────────────────────────────────────────────────────────────

export type ShopCardData = {
  id: string;
  isAcceptingOrders: boolean;
  isOpenNow?: boolean;
  distanceKm?: number | null;
  deliveryFee?: string | number | null;
  estimatedDeliveryMinutes?: number | null;
  profile: {
    shopName: string;
    slug: string | null;
    logoUrl: string | null;
    bannerUrl: string | null;
    logo?: ImageData;
    banner?: ImageData;
    description: string | null;
    cuisineType: string | null;
    city: string | null;
    avgRating: number;
    totalReviews: number;
  } | null;
  settings: {
    latitude?: number | null;
    longitude?: number | null;
    avgPrepTimeMins: number | null;
    minOrderAmount: number | null;
    deliveryFee?: string | number | null;
    freeDeliveryMin?: string | number | null;
    serviceRadiusKm?: number | null;
    openingMinutes?: number | null;
    closingMinutes?: number | null;
  } | null;
};

export const shopCardVariants = {
  hidden: { opacity: 0, y: 14 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] as const },
  },
};

export function ShopCardSkeleton() {
  return (
    <div className="space-y-3">
      <div className="h-[148px] w-full animate-pulse rounded-[14px] bg-[#ECF0F4]" />
      <div className="space-y-2">
        <div className="h-5 w-2/3 animate-pulse rounded-md bg-[#ECF0F4]" />
        <div className="h-3.5 w-1/2 animate-pulse rounded-md bg-[#F3F5F8]" />
        <div className="flex items-center gap-5 pt-1">
          <div className="h-4 w-12 animate-pulse rounded bg-[#ECF0F4]" />
          <div className="h-4 w-14 animate-pulse rounded bg-[#ECF0F4]" />
          <div className="h-4 w-16 animate-pulse rounded bg-[#ECF0F4]" />
        </div>
      </div>
    </div>
  );
}

export default function ShopCard({ shop }: { shop: ShopCardData }) {
  const queryClient = useQueryClient();
  const { showAuthModal } = useAuthModal();
  const { isAuthenticated } = useCustomer();
  const { location } = useLocation();
  const profile = shop.profile;
  if (!profile) return null;

  const slug = profile.slug || profile.shopName.toLowerCase().replace(/\s+/g, '-');
  const metrics = getShopDeliveryMetrics(location, shop);
  const canShowFee = Boolean(location?.zoneId || metrics.distanceKm !== null) && metrics.withinRadius;
  const deliveryLabel = canShowFee && metrics.deliveryFee !== null
    ? metrics.deliveryFee === 0 ? 'Free delivery' : formatCurrency(metrics.deliveryFee)
    : null;
  const prepMinutes = shop.settings?.avgPrepTimeMins;
  const timeLabel = metrics.distanceKm !== null && metrics.withinRadius
    ? `${metrics.etaMinutes} min delivery`
    : prepMinutes != null && prepMinutes > 0 ? `${prepMinutes} min prep` : null;
  const isFeatured = profile.avgRating >= 4.7 && profile.totalReviews >= 20;

  const { data: savedShops } = useQuery({
    queryKey: ['saved-shops'],
    queryFn: () => shopApi.getSavedShops(),
    enabled: isAuthenticated,
    staleTime: 60 * 1000,
  });

  const isSaved =
    Array.isArray(savedShops) &&
    savedShops.some((s: { shopId?: string }) => s.shopId === shop.id);

  const saveMutation = useMutation({
    mutationFn: () => shopApi.saveShop(shop.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved-shops'] });
      toast.success('Shop saved');
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : 'Failed to save shop'),
  });

  const unsaveMutation = useMutation({
    mutationFn: () => shopApi.unsaveShop(shop.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved-shops'] });
      toast.success('Shop removed from saved');
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : 'Failed to remove shop'),
  });

  const handleToggleSave = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      showAuthModal('login');
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(8);
    }
    if (isSaved) {
      unsaveMutation.mutate();
    } else {
      saveMutation.mutate();
    }
  };

  return (
    <motion.article
      variants={shopCardVariants}
      whileTap={{ scale: 0.985 }}
      className="group relative"
    >
      <Link href={`/shop/${slug}`} className="block">
        {/* Banner Image matching Figma Home V.1 borderless card */}
        <div className="relative h-[148px] sm:h-[164px] w-full overflow-hidden rounded-[14px] bg-[#ECF0F4]">
          <AppImage
            image={profile.banner ?? profile.bannerUrl}
            alt={profile.shopName}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            fallback="shop"
            imageClassName="transition-transform duration-500 group-hover:scale-105"
          />

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent" />

          {/* Status & Distance Badges */}
          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
            {isFeatured && (
              <span className="rounded-full bg-[#FF7622] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm">
                Popular
              </span>
            )}
            {!(shop.isOpenNow ?? shop.isAcceptingOrders) && (
              <span className="rounded-full bg-[#181C2E]/85 backdrop-blur-md px-2.5 py-0.5 text-[11px] font-bold text-white">
                Closed
              </span>
            )}
            {metrics.distanceKm !== null && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold backdrop-blur-md shadow-xs ${
                  metrics.withinRadius
                    ? 'bg-white/92 text-[#181C2E]'
                    : 'bg-[#181C2E]/80 text-white'
                }`}
              >
                {metrics.distanceKm.toFixed(1)} km
              </span>
            )}
          </div>

          {/* Favorite Button */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.85 }}
            onClick={handleToggleSave}
            disabled={saveMutation.isPending || unsaveMutation.isPending}
            aria-label={isSaved ? 'Remove from saved' : 'Save restaurant'}
            className="absolute top-2.5 right-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/92 backdrop-blur-md shadow-sm transition hover:scale-105"
          >
            <UiIcon
              name="heart"
              filled={isSaved}
              className={`h-4 w-4 transition-colors ${
                isSaved ? 'text-[#FF7622]' : 'text-[#646982]'
              }`}
            />
          </motion.button>
        </div>

        {/* Details cleanly aligned underneath banner */}
        <div className="mt-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-[19px] font-medium text-[#181C2E] dark:text-foreground truncate group-hover:text-[#FF7622] transition-colors">
              {profile.shopName}
            </h3>
            {!metrics.withinRadius && metrics.distanceKm !== null && (
              <span className="shrink-0 text-[11px] font-semibold text-amber-600">
                Out of zone
              </span>
            )}
          </div>

          <p className="mt-0.5 text-[13px] text-[#A0A5BA] truncate">
            {profile.cuisineType
              ? profile.cuisineType
                  .split(/[,/]/)
                  .map((s) => s.trim())
                  .join(' - ')
              : 'Pizza - Burger - Fresh'}
          </p>

          {/* Rating · Delivery · Time */}
          <div className="mt-2.5 flex items-center gap-6 text-[14px] text-[#181C2E] dark:text-foreground">
            <span className="inline-flex items-center gap-1.5 font-bold">
              <UiIcon name="star" filled className="h-[18px] w-[18px] text-[#FF7622]" />
              <span>{profile.totalReviews > 0 && Number(profile.avgRating) > 0 ? Number(profile.avgRating).toFixed(1) : 'No ratings yet'}</span>
            </span>

            {deliveryLabel && <span className="inline-flex items-center gap-1.5 font-normal">
              <UiIcon name="car" className="h-[18px] w-[18px] text-[#FF7622]" />
              <span>{deliveryLabel}</span>
            </span>}

            {timeLabel && <span className="inline-flex items-center gap-1.5 font-normal">
              <UiIcon name="watch" className="h-[18px] w-[18px] text-[#FF7622]" />
              <span>{timeLabel}</span>
            </span>}
          </div>
        </div>
      </Link>
    </motion.article>
  );
}
