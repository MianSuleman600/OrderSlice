'use client';

import { useState, useEffect } from 'react';
import { Banner } from '@/src/features/banners/types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Clock, ShoppingCart, Info } from 'lucide-react';
import { formatCountdown } from '@/src/features/banners/utils/dateHelpers';
import { AppImage } from '@/src/components/media/AppImage';

interface BannerPreviewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  banner: Banner | null;
}

export function BannerPreview({ open, onOpenChange, banner }: BannerPreviewProps) {
  const [countdown, setCountdown] = useState<string>('');

  useEffect(() => {
    if (!banner?.hasCountdown || !banner.countdownEnd) return;

    const updateCountdown = () => {
      setCountdown(formatCountdown(banner.countdownEnd!));
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [banner]);

  if (!banner) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl p-0 overflow-hidden border-none bg-transparent shadow-2xl">
        {/* Hidden Header for Accessibility but kept for structure */}
        <div className="sr-only">
          <DialogHeader>
            <DialogTitle>{banner.title} Preview</DialogTitle>
            <DialogDescription>Customer View Mockup</DialogDescription>
          </DialogHeader>
        </div>

        {/* ── Main Banner Mockup ────────────────────────────────────────── */}
        <div className="relative w-full aspect-[21/9] md:aspect-[21/7] min-h-[220px] overflow-hidden bg-muted shadow-inner group">
          <AppImage image={banner.image ?? banner.imageUrl} alt={banner.title} fill fallback="shop"
            sizes="(min-width: 1024px) 900px, 92vw" priority />
          
          {/* Industry Standard Gradient Overlay (Darker on the left for text legibility) */}
          <div className="absolute inset-0 bg-linear-to-r from-black/80 via-black/40 to-transparent" />

          {/* Content Layer */}
          <div className="absolute inset-0 flex flex-col justify-center px-8 md:px-16">
            <div className="max-w-2xl space-y-4 md:space-y-6">
              
              {/* Title & Subtitle Group */}
              <div className="space-y-2">
                <h1 className="text-3xl md:text-5xl lg:text-6xl font-black text-white tracking-tight leading-[1.1] text-wrap-balance drop-shadow-md">
                  {banner.title}
                </h1>
                {banner.subtitle && (
                  <p className="text-sm md:text-xl text-white/80 font-medium max-w-lg leading-relaxed drop-shadow-sm">
                    {banner.subtitle}
                  </p>
                )}
              </div>

              {/* ── Actions Row (Countdown + Button) ───────────────────── */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                {/* Countdown: High Contrast Badge with Glassmorphism */}
                {banner.hasCountdown && banner.countdownEnd && (
                  <div className="flex items-center gap-2 bg-destructive text-destructive-foreground px-4 py-3 rounded-xl font-mono text-lg md:text-xl font-bold shadow-lg ring-1 ring-white/20 backdrop-blur-sm">
                    <Clock className="w-5 h-5 animate-pulse" />
                    {countdown || "00:00:00"}
                  </div>
                )}

                {/* Main CTA: Primary Theme Color */}
                {banner.linkType !== 'none' && (
                  <button className="group/btn relative overflow-hidden bg-primary text-primary-foreground hover:bg-primary/90 font-bold py-3.5 px-8 rounded-xl text-base md:text-lg transition-all duration-300 hover:shadow-[0_0_20px_rgba(var(--color-primary),0.4)] active:scale-95 flex items-center gap-2">
                    <ShoppingCart className="w-5 h-5 transition-transform group-hover/btn:-translate-y-1" />
                    Order Now
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Top Right Label */}
          <div className="absolute top-6 right-6">
            <Badge className="bg-white/10 hover:bg-white/20 text-white backdrop-blur-xl border-white/20 px-4 py-1.5 uppercase tracking-widest text-[10px] font-bold">
              Live Preview
            </Badge>
          </div>
        </div>

        {/* ── Targeting Metadata Footer ─────────────────────────────────── */}
        <div className="bg-card p-4 border-t border-border flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary" className="gap-1.5 py-1">
              <Info className="w-3.5 h-3.5" />
              Target: {banner.linkType.replace('_', ' ')}
            </Badge>
            
            {banner.targetDays && banner.targetDays.length > 0 && (
              <Badge variant="outline" className="border-primary/30 text-primary">
                {banner.targetDays.length === 7 ? 'Active Daily' : `${banner.targetDays.length} Scheduled Days`}
              </Badge>
            )}
            
            {banner.targetWeather && banner.targetWeather.length > 0 && (
              <Badge variant="outline" className="border-blue-400/30 text-blue-500">
                Weather: {banner.targetWeather.join(', ')}
              </Badge>
            )}
          </div>
          
          <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
            Banner Preview Mode
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
