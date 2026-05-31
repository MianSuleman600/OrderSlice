// src/features/banners/components/banner/BannerCard.tsx
'use client';

import { Banner } from '@/src/features/banners/types';
import { Card } from '@/components/ui/card';
import { Edit2, Trash2, Eye, Calendar, Clock, Link as LinkIcon } from 'lucide-react';
import { getBannerStatus } from '@/src/features/banners/utils/targetingEngine';
import { formatDate } from '@/src/features/banners/utils/dateHelpers';
import { cn } from '@/lib/utils';
import Image from 'next/image';

interface BannerCardProps {
  banner: Banner;
  onEdit: (banner: Banner) => void;
  onDelete: (banner: Banner) => void;
  onPreview: (banner: Banner) => void;
}

const STATUS_COLORS: Record<string, string> = {
  active: 'bg-emerald-500',
  scheduled: 'bg-blue-500',
  expired: 'bg-rose-500',
  inactive: 'bg-zinc-500',
};

export function BannerCard({ banner, onEdit, onDelete, onPreview }: BannerCardProps) {
  const status = getBannerStatus(banner);
  const statusColor = STATUS_COLORS[status.status] || STATUS_COLORS.inactive;

  return (
    <Card
      className="group relative h-[400px] w-full overflow-hidden border-none bg-black rounded-xl cursor-pointer shadow-2xl transition-all duration-500"
      onClick={() => onPreview(banner)}
    >
      {/* IMAGE SECTION - 80% Height */}
      <div className="relative h-[80%] w-full overflow-hidden bg-zinc-900">
        <Image
          src={banner.imageUrl}
          alt={banner.title}
          fill
          priority
          className="object-cover z-0 transition-transform duration-700 ease-out group-hover:scale-105 opacity-70 group-hover:opacity-100"
        />
        
        {/* CINEMATIC GRADIENT */}
        <div className="absolute inset-0 z-10 bg-linear-to-t from-black via-black/20 to-transparent pointer-events-none" />

        {/* TOP BADGES: Status & Flash */}
        <div className="absolute top-4 left-4 right-4 z-20 flex justify-between items-center">
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-black/40 backdrop-blur-xl border border-white/10 rounded-full">
            <div className={cn("w-1.5 h-1.5 rounded-full animate-pulse", statusColor)} />
            <span className="text-[10px] font-black text-white uppercase tracking-widest">
              {status.status}
            </span>
          </div>

          {banner.hasCountdown && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/90 text-primary-foreground rounded-full shadow-lg">
              <Clock size={12} strokeWidth={3} />
              <span className="text-[9px] font-black uppercase tracking-tighter">Limited</span>
            </div>
          )}
        </div>

        {/* TEXT OVERLAY */}
        <div className="absolute bottom-6 left-6 right-6 z-20 transition-transform duration-500 group-hover:-translate-y-2">
          <p className="text-[10px] font-bold text-primary uppercase tracking-[0.3em] mb-1">Campaign</p>
          <h3 className="text-2xl font-black text-white uppercase italic tracking-tighter drop-shadow-lg line-clamp-1">
            {banner.title}
          </h3>
          
          {/* Sub-info visible on hover */}
          <div className="max-h-0 opacity-0 group-hover:max-h-20 group-hover:opacity-100 transition-all duration-500 ease-in-out">
            <div className="flex items-center gap-3 mt-3 text-zinc-300">
              <div className="flex items-center gap-1">
                <Calendar size={12} className="text-primary" />
                <span className="text-[10px] font-semibold">{banner.startDate ? formatDate(banner.startDate) : "Always on"}</span>
              </div>
              <div className="w-1 h-1 rounded-full bg-zinc-700" />
              <div className="flex items-center gap-1">
                <LinkIcon size={12} className="text-primary" />
                <span className="text-[10px] font-semibold uppercase">{banner.linkType}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ACTION SECTION - 20% Height */}
      <div className="h-[20%] w-full bg-[#080808] flex items-center justify-between px-5 border-t border-white/5 z-30 relative">
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(banner);
            }}
            className="cursor-pointer flex items-center gap-2 px-4 py-2.5 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white hover:bg-primary transition-all text-[10px] font-black uppercase tracking-[0.15em]"
          >
            <Edit2 size={12} strokeWidth={3} />
            Edit
          </button>
          
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(banner);
            }}
            className="cursor-pointer flex items-center justify-center h-9 w-9 rounded-lg bg-zinc-900 text-zinc-500 hover:text-white hover:bg-destructive transition-all"
          >
            <Trash2 size={14} strokeWidth={2.5} />
          </button>
        </div>
        
        <button 
          onClick={(e) => {
            e.stopPropagation();
            onPreview(banner);
          }}
          className="h-10 px-4 flex items-center gap-2 rounded-xl bg-zinc-900 text-zinc-300 hover:bg-white hover:text-black transition-all cursor-pointer border border-white/5"
        >
          <span className="text-[10px] font-black uppercase tracking-widest">Preview</span>
          <Eye size={16} strokeWidth={2.5} />
        </button>
      </div>
    </Card>
  );
}
