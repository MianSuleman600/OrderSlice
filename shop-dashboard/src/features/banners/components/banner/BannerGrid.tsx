// src/features/banners/components/banner/BannerGrid.tsx
'use client';

import { Banner } from '@/src/features/banners/types';
import { BannerCard } from './BannerCard';
import { ImageOff } from 'lucide-react';
import { getBannerStatus } from '@/src/features/banners/utils/targetingEngine';
import { LoadingState } from '@/components/ui/loading';

interface BannerGridProps {
  banners: Banner[];
  isLoading: boolean;
  onEdit: (banner: Banner) => void;
  onDelete: (banner: Banner) => void;
  onPreview: (banner: Banner) => void;
}

// ─── Minimalist Stats bar ──────────────────────────────────────────────────
function StatsBar({ total, active }: { total: number; active: number }) {
  return (
    <div className="flex items-center gap-6 px-1 mb-8">
      <div className="flex flex-col gap-0.5">
        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/60">Total</span>
        <span className="text-sm font-semibold text-foreground tracking-tight">{total} Banners</span>
      </div>
      
      <div className="w-px h-6 bg-border/60" />

      <div className="flex flex-col gap-0.5">
        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/60">Status</span>
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          <span className="text-sm font-semibold text-emerald-600 tracking-tight">{active} Active</span>
        </div>
      </div>
    </div>
  );
}

// ─── Component ─────────────────────────────────────────────────────────────

export function BannerGrid({ banners, isLoading, onEdit, onDelete, onPreview }: BannerGridProps) {

  if (isLoading) {
    return (
      <LoadingState
        className="py-32"
        size="md"
        label="Syncing banners..."
      />
    );
  }

  if (banners.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4 text-center border border-dashed border-border/60 rounded-2xl bg-muted/5">
        <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center">
          <ImageOff className="w-5 h-5 text-muted-foreground/40" />
        </div>
        <div className="space-y-1 px-4">
          <h3 className="text-sm font-semibold text-foreground">No Campaign Data</h3>
          <p className="text-xs text-muted-foreground max-w-[240px] leading-relaxed">
            Your campaign inventory is empty. Start by adding a hero banner to your storefront.
          </p>
        </div>
      </div>
    );
  }

  const activeCount = banners.filter((b) => getBannerStatus(b).status === 'active').length;

  return (
    <div className="animate-in fade-in duration-700">
      <StatsBar total={banners.length} active={activeCount} />
      
      {/* Grid Layout:
         1 col (mobile)
         2 cols (tablet)
         3 cols (large desktop)
      */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {banners.map((banner) => (
          <BannerCard
            key={banner.id}
            banner={banner}
            onEdit={onEdit}
            onDelete={onDelete}
            onPreview={onPreview}
          />
        ))}
      </div>
    </div>
  );
}
