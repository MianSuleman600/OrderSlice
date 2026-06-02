'use client';

import { useState } from 'react';
import { useBanners } from '@/src/features/banners/hooks/useBanners';
import { BannerGrid } from '@/src/features/banners/components/banner/BannerGrid';
import { BannerFormDialog } from '@/src/features/banners/components/banner/BannerFormDialog';
import { DeleteBannerDialog } from '@/src/features/banners/components/banner/DeleteBannerDialog';
import { BannerPreview } from '@/src/features/banners/components/banner/BannerPreview';
import { Banner } from '@/src/features/banners/types';
import { BannerFormData } from '@/src/features/banners/schemas/bannerSchema';
import { Button } from '@/components/ui/button';
import { Plus, TrendingUp, CalendarClock, CalendarOff, Image as ImageIcon } from 'lucide-react';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { getBannerStatus } from '@/src/features/banners/utils/targetingEngine';
import { cn } from '@/lib/utils';
import { LoadingState } from '@/components/ui/loading';
import { useIsMounted } from '@/src/hooks/useIsMounted';

interface StatCardProps {
  label: string;
  value: number;
  icon: React.ElementType;
  accent: 'primary' | 'emerald' | 'blue' | 'red';
}

function StatCard({ label, value, icon: Icon, accent }: StatCardProps) {
  const themes = {
    primary: 'text-primary bg-primary/5 border-primary/10',
    emerald: 'text-emerald-600 bg-emerald-50 border-emerald-100',
    blue: 'text-blue-600 bg-blue-50 border-blue-100',
    red: 'text-rose-600 bg-rose-50 border-rose-100',
  };

  return (
    <div className="group bg-background border border-border/60 rounded-xl p-5 transition-all hover:border-border hover:bg-muted/5">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
            {label}
          </p>
          <p className={cn('text-2xl font-semibold tabular-nums tracking-tight', themes[accent].split(' ')[0])}>
            {value}
          </p>
        </div>
        <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center border transition-colors', themes[accent])}>
          <Icon className="w-5 h-5" strokeWidth={2} />
        </div>
      </div>
    </div>
  );
}

export default function BannersPage() {
  const isMounted = useIsMounted();
  const { shop, isLoading: isShopLoading } = useShop();
  const {
    banners,
    isLoading,
    createBanner,
    updateBanner,
    deleteBanner,
    uploadImage,
    isCreating,
    isUpdating,
    isDeleting,
    isUploadingImage,
  } = useBanners();

  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [selectedBanner, setSelectedBanner] = useState<Banner | null>(null);

  const stats = banners.reduce(
    (acc, b) => {
      const s = getBannerStatus(b).status;
      if (s === 'active') acc.active += 1;
      if (s === 'scheduled') acc.scheduled += 1;
      if (s === 'expired') acc.expired += 1;
      return acc;
    },
    { active: 0, scheduled: 0, expired: 0 },
  );

  if (!isMounted || isShopLoading || !shop) {
    return (
      <LoadingState
        className="h-[calc(100vh-12rem)]"
        label="Loading banners..."
        description="Syncing campaigns."
      />
    );
  }

return (
    <div className="space-y-6 sm:space-y-8 pb-20">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 sm:gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-primary animate-pulse" />
            <p className="text-xs font-black uppercase tracking-wider text-primary">Banners &amp; Promotions</p>
          </div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold sm:font-black tracking-tight text-foreground uppercase">
            Promotions
          </h1>
          <p className="text-sm font-medium text-muted-foreground max-w-md leading-relaxed">
            Manage your store&apos;s visual real-estate.
          </p>
        </div>

        <Button
          onClick={() => { setSelectedBanner(null); setFormDialogOpen(true); }}
          className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg font-bold uppercase text-xs tracking-wider h-11 px-6 rounded-xl w-full sm:w-auto"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Banner
        </Button>
      </header>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <StatCard label="Total" value={banners.length} icon={ImageIcon} accent="primary" />
        <StatCard label="Live" value={stats.active} icon={TrendingUp} accent="emerald" />
        <StatCard label="Upcoming" value={stats.scheduled} icon={CalendarClock} accent="blue" />
        <StatCard label="Archived" value={stats.expired} icon={CalendarOff} accent="red" />
      </div>

      <section className="pt-2 sm:pt-4" aria-label="Banner campaigns">
        <div className="flex items-center gap-2 mb-4">
          <div className="h-4 w-1 bg-primary rounded-full" />
          <h2 className="text-xs font-black uppercase tracking-widest text-muted-foreground">Recent Campaigns</h2>
        </div>

        <BannerGrid
          banners={banners}
          isLoading={isLoading}
          onEdit={(b) => { setSelectedBanner(b); setFormDialogOpen(true); }}
          onDelete={(b) => { setSelectedBanner(b); setDeleteDialogOpen(true); }}
          onPreview={(b) => { setSelectedBanner(b); setPreviewDialogOpen(true); }}
        />

        {banners.length === 0 && !isLoading && (
          <div className="flex flex-col items-center justify-center py-20 border-2 border-dashed border-border rounded-3xl bg-muted/20">
            <ImageIcon className="h-12 w-12 text-muted-foreground/30 mb-4" />
            <p className="font-bold text-foreground">No active banners found</p>
            <p className="text-sm text-muted-foreground">Click the &quot;Add New Banner&quot; button to start your first campaign.</p>
          </div>
        )}
      </section>

      <BannerFormDialog
        open={formDialogOpen}
        onOpenChange={setFormDialogOpen}
        banner={selectedBanner}
        existingBanners={banners}
        onSubmit={(data) => {
          if (selectedBanner) {
            updateBanner(
              { id: selectedBanner.id, data },
              { onSuccess: () => { setFormDialogOpen(false); setSelectedBanner(null); } }
            );
            return;
          }

          createBanner(data as BannerFormData, {
            onSuccess: () => { setFormDialogOpen(false); setSelectedBanner(null); }
          });
        }}
        onUploadImage={uploadImage}
        isSubmitting={isCreating || isUpdating}
        isUploadingImage={isUploadingImage}
      />

      <DeleteBannerDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        banner={selectedBanner}
        onConfirm={() => {
          if (selectedBanner) {
            deleteBanner(selectedBanner.id, {
              onSuccess: () => { setDeleteDialogOpen(false); setSelectedBanner(null); }
            });
          }
        }}
        isDeleting={isDeleting}
      />

      <BannerPreview
        open={previewDialogOpen}
        onOpenChange={setPreviewDialogOpen}
        banner={selectedBanner}
      />
    </div>
  );
}
