'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Star, Timer, Heart } from 'lucide-react';
import { motion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { shopApi } from '@/features/shops/api/shopApi';
import { useAuthModal } from '@/src/providers/AuthModalProvider';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { toast } from 'react-hot-toast';

// ─── Types ────────────────────────────────────────────────────────────────────

export type ShopCardData = {
  id: string;
  isAcceptingOrders: boolean;
  profile: {
    shopName: string;
    slug: string | null;
    logoUrl: string | null;
    bannerUrl: string | null;
    description: string | null;
    cuisineType: string | null;
    city: string | null;
    avgRating: number;
    totalReviews: number;
  } | null;
  settings: {
    avgPrepTimeMins: number | null;
    minOrderAmount: number | null;
    serviceRadiusKm?: number | null;
    openingMinutes?: number | null;
    closingMinutes?: number | null;
  } | null;
};

// ─── Card item variants — lets parent stagger container animate children ──────

export const shopCardVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] as const },
  },
};

// ─── Skeleton ─────────────────────────────────────────────────────────────────

export function ShopCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl bg-card border border-border/30 shadow-[0_2px_8px_rgba(40,23,19,0.04)]">
      <div className="h-48 animate-pulse bg-muted/60" />
      <div className="p-4">
        <div className="flex justify-between items-start mb-2">
          <div className="h-5 w-3/4 animate-pulse rounded bg-muted/60" />
          <div className="h-5 w-10 animate-pulse rounded bg-muted/60" />
        </div>
        <div className="h-3 w-1/2 animate-pulse rounded bg-muted/60 mb-3" />
        <div className="h-6 w-24 animate-pulse rounded bg-muted/60" />
      </div>
    </div>
  );
}

// ─── Card ─────────────────────────────────────────────────────────────────────

export default function ShopCard({ shop }: { shop: ShopCardData }) {
  const queryClient = useQueryClient();
  const { showAuthModal } = useAuthModal();
  const { isAuthenticated } = useCustomer();
  const profile = shop.profile;
  if (!profile) return null;

  const slug = profile.slug || profile.shopName.toLowerCase().replace(/\s+/g, '-');
  const avgPrep = shop.settings?.avgPrepTimeMins;
  const prepTime = avgPrep ? `${avgPrep}-${avgPrep + 10} min` : '20-30 min';
  const isFeatured = profile.avgRating >= 4.8 && profile.totalReviews > 100;

  const { data: savedShops } = useQuery({
    queryKey: ['saved-shops'],
    queryFn: () => shopApi.getSavedShops(),
    enabled: isAuthenticated,
    staleTime: 60 * 1000,
  });

  const isSaved = Array.isArray(savedShops) && savedShops.some((s: { shopId?: string }) => s.shopId === shop.id);

  const saveMutation = useMutation({
    mutationFn: () => shopApi.saveShop(shop.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved-shops'] });
      toast.success('Shop saved');
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Failed to save shop'),
  });

  const unsaveMutation = useMutation({
    mutationFn: () => shopApi.unsaveShop(shop.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved-shops'] });
      toast.success('Shop removed from saved');
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Failed to remove shop'),
  });

  const handleToggleSave = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!isAuthenticated) { showAuthModal('login'); return; }
    if (isSaved) { unsaveMutation.mutate(); } else { saveMutation.mutate(); }
  };

  return (
    <motion.article
      variants={shopCardVariants}
      className={`bg-card rounded-[18px] overflow-hidden shadow-[0_2px_8px_rgba(0,0,0,0.04)] border ${isFeatured ? 'border-primary/50' : 'border-border/60'} hover:shadow-lg hover:border-primary/20 transition-all group relative`}
    >
      <Link href={`/shop/${slug}`} className="block">
        {/* ── Banner ── */}
        <div className="relative h-48 w-full overflow-hidden bg-muted/30">
          {profile.bannerUrl ? (
            <Image
              src={profile.bannerUrl}
              alt={profile.shopName}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
             <div
              className="absolute inset-0 transition-transform duration-700 ease-out group-hover:scale-105"
              style={{
                background: `radial-gradient(circle at 30% 50%, hsl(15 90% 64% / 0.35), transparent 55%),
                             radial-gradient(circle at 80% 20%, hsl(45 90% 65% / 0.25), transparent 45%),
                             linear-gradient(135deg, hsl(15 90% 96%), hsl(35 80% 92%))`,
              }}
            />
          )}

          {/* Featured Badge */}
          {isFeatured && (
            <div className="absolute top-2 left-2 bg-primary text-primary-foreground px-2 py-1 rounded text-[12px] font-semibold shadow-sm">
              Featured
            </div>
          )}

          {/* Favorite Button */}
          <button
            type="button"
            className="absolute top-3 right-3 bg-background/95 backdrop-blur-md rounded-full p-2 shadow-sm text-muted-foreground hover:text-red-500 transition-all z-10 hover:scale-110 active:scale-95"
            onClick={handleToggleSave}
            disabled={saveMutation.isPending || unsaveMutation.isPending}
          >
            <Heart className={`h-4 w-4 transition-colors ${isSaved ? 'fill-red-500 text-red-500' : ''}`} />
          </button>

          {/* Timer Pill */}
          <div className="absolute bottom-2 left-2 bg-background/80 backdrop-blur-[12px] border border-border/50 px-2 py-1 rounded">
            <span className="text-[12px] font-medium text-foreground flex items-center gap-1">
              <Timer className="h-3.5 w-3.5 text-primary" /> {prepTime}
            </span>
          </div>
        </div>

        {/* ── Content ── */}
        <div className="p-4">
          <div className="flex justify-between items-start mb-1">
            <h3 className="text-[20px] font-display font-semibold text-foreground truncate group-hover:text-primary transition-colors">
              {profile.shopName}
            </h3>
            <div className="flex items-center gap-1 bg-muted/60 px-1.5 py-0.5 rounded text-[12px] font-bold text-foreground">
              {profile.avgRating > 0 ? profile.avgRating.toFixed(1) : 'New'} 
              <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
            </div>
          </div>
          
          <p className="text-[14px] text-muted-foreground mb-3 truncate">
            {profile.cuisineType || 'Restaurant'}
          </p>
          
          <div className="flex items-center gap-2">
            <span className="bg-muted/40 px-2 py-1 rounded text-[12px] font-medium text-muted-foreground">
              {prepTime}
            </span>
            {!shop.isAcceptingOrders && (
               <span className="bg-destructive/10 text-destructive px-2 py-1 rounded text-[12px] font-bold">
                 Closed
               </span>
            )}
          </div>
        </div>
      </Link>
    </motion.article>
  );
}