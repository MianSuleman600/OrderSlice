'use client';

import { MenuItem } from '@/src/features/menu/types';
import { formatPrice } from '@/src/features/menu/utils/priceCalculations';
import { Edit2, Trash2, Package, Star, TrendingUp, Sparkles, Clock } from 'lucide-react';
import { AppImage } from '@/src/components/media/AppImage';
import { cn } from '@/lib/utils';

interface ItemCardProps {
  item: MenuItem;
  categoryHidden: boolean;
  isUpdating: boolean;
  onChangeVisibility: (item: MenuItem) => void;
  onEdit: (item: MenuItem) => void;
  onDelete: (item: MenuItem) => void;
}

export function ItemCard({ item, categoryHidden, isUpdating, onChangeVisibility, onEdit, onDelete }: ItemCardProps) {
  const visibleOnMenu = item.isActive && !categoryHidden;
  const visibilityAction = item.isActive ? 'Hide' : categoryHidden ? 'Enable' : 'Publish';
  const primaryImage =
    (item.image?.src ? item.image : null) ||
    item.imageUrl ||
    item.images?.find((img) => img.isPrimary)?.imageUrl ||
    item.images?.[0]?.imageUrl ||
    null;

  const isFeatured = item.itemBadge === 'featured' || item.isFeatured || false;
  const isBestseller = item.itemBadge === 'bestseller' || item.isBestseller || false;
  const isNew = item.itemBadge === 'new' || item.isNew || false;

  const badge = isFeatured
    ? { label: 'Featured', icon: <Star className="w-3 h-3 fill-current" />, color: 'bg-primary text-primary-foreground' }
    : isBestseller
      ? { label: 'Bestseller', icon: <TrendingUp className="w-3 h-3" />, color: 'bg-emerald-500 text-white' }
      : isNew
        ? { label: 'New', icon: <Sparkles className="w-3 h-3" />, color: 'bg-blue-500 text-white' }
        : null;

  const prepTime = item.displayPrepTime ?? item.preparationTime ?? null;
  const basePrice = Number(item.sellingPrice ?? item.basePrice ?? 0);
  const variantCount = item.variants?.length || 0;
  const MAX_VISIBLE_VARIANTS = 3;

  return (
    <div className="group relative w-full overflow-hidden border-none bg-black rounded-xl cursor-pointer shadow-2xl transition-all duration-500 flex flex-col">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-900 shrink-0">
        {primaryImage ? (
          <AppImage image={primaryImage} alt={item.name} fill
            sizes="(min-width: 1280px) 260px, (min-width: 768px) 30vw, 45vw"
            imageClassName="z-0 transition-transform duration-700 ease-out group-hover:scale-110 opacity-70 group-hover:opacity-100" />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Package className="h-10 w-10 text-zinc-800" />
          </div>
        )}

        <div className="absolute inset-0 z-10 bg-gradient-to-t from-black via-black/20 to-transparent pointer-events-none" />

        <div className="absolute top-4 left-4 right-4 z-20 flex justify-between items-start">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 px-3 py-1 bg-black/40 backdrop-blur-md border border-white/10 rounded-full">
              <div className={cn('w-1.5 h-1.5 rounded-full', visibleOnMenu ? 'bg-emerald-500' : 'bg-zinc-600')} />
              <span className="text-[9px] font-black text-white uppercase tracking-widest">
                {visibleOnMenu ? 'Published' : item.isActive ? 'Category hidden' : 'Hidden'}
              </span>
            </div>
            {badge && (
              <div className={cn('flex items-center gap-1.5 px-2.5 py-1 rounded-full shadow-lg', badge.color)}>
                {badge.icon}
                <span className="text-[9px] font-black uppercase tracking-tight">{badge.label}</span>
              </div>
            )}
          </div>

          {prepTime && (
            <div className="flex items-center gap-1.5 px-3 py-1 bg-white/10 backdrop-blur-md border border-white/10 rounded-full text-white">
              <Clock size={10} strokeWidth={3} />
              <span className="text-[9px] font-black uppercase">{prepTime}m</span>
            </div>
          )}
        </div>

        <div className="absolute bottom-4 left-5 right-5 z-20 transition-transform duration-500 group-hover:-translate-y-1">
          {item.rating != null && item.rating > 0 && <div className="flex items-center gap-2 mb-1">
            <Star className="w-3 h-3 text-primary fill-primary" />
            <span className="text-[11px] font-black text-white">{Number(item.rating).toFixed(1)}</span>
          </div>}
          <h3 className="text-xl font-black text-white uppercase italic tracking-tighter line-clamp-1 drop-shadow-md">
            {item.name}
          </h3>
        </div>
      </div>

      <div className="w-full bg-[#080808] z-30 relative border-t border-white/5">
        <div className="px-5 pt-4 pb-4 space-y-3">
          {item.hasVariants && variantCount > 0 ? (
            <div className="space-y-2">
              {item.variants!.slice(0, MAX_VISIBLE_VARIANTS).map((variant) => (
                <div
                  key={variant.id}
                  className="rounded-lg bg-zinc-900/60 border border-white/5 px-3 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black text-zinc-300 uppercase tracking-widest">
                      {variant.sizeName}
                    </span>
                    <span className="text-[11px] font-black text-primary whitespace-nowrap">
                      {formatPrice(Number(variant.sellingPrice))}
                    </span>
                  </div>
                </div>
              ))}
              {variantCount > MAX_VISIBLE_VARIANTS && (
                <div className="text-center py-1.5">
                  <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                    +{variantCount - MAX_VISIBLE_VARIANTS} more size{variantCount - MAX_VISIBLE_VARIANTS > 1 ? 's' : ''}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-white/5 bg-zinc-900/60 p-4">
              <div className="flex items-center gap-2 justify-center">
                <span className="text-lg font-black text-primary">{formatPrice(basePrice)}</span>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 pb-5 flex items-center gap-2">
          <button
            type="button"
            disabled={isUpdating}
            aria-label={`${visibilityAction} ${item.name}`}
            onClick={() => onChangeVisibility(item)}
            className="h-10 rounded-lg bg-zinc-900 px-3 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {visibilityAction}
          </button>
          <button
            type="button"
            disabled={isUpdating}
            onClick={(e) => {
              e.stopPropagation();
              onEdit(item);
            }}
            className="flex-1 flex items-center justify-center gap-2 h-10 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white hover:bg-primary transition-all text-[10px] font-black uppercase tracking-[0.2em]"
          >
            <Edit2 size={12} strokeWidth={3} />
            Modify
          </button>

          <button
            type="button"
            disabled={isUpdating}
            aria-label={`Delete ${item.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onDelete(item);
            }}
            className="flex items-center justify-center h-10 w-10 rounded-lg bg-zinc-900 text-zinc-500 hover:text-white hover:bg-destructive transition-all border border-white/5"
          >
            <Trash2 size={14} strokeWidth={2.5} />
          </button>
        </div>
      </div>
    </div>
  );
}

function PriceMeta({
  label,
  value,
  emphasize = false,
}: {
  label: string;
  value: string;
  emphasize?: boolean;
}) {
  return (
    <div className="flex-1 flex flex-col gap-1 rounded-lg border border-white/5 bg-black/30 px-2 py-2 min-w-0">
      <span className="text-[9px] text-zinc-500 uppercase tracking-wide whitespace-nowrap">{label}</span>
      <span className={cn(
        'text-[11px] font-bold leading-none whitespace-nowrap',
        emphasize ? 'text-primary' : 'text-white',
      )}>
        {value}
      </span>
    </div>
  );
}
