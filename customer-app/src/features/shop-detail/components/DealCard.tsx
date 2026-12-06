'use client';

import { useState } from 'react';
import { ChevronDown, Plus, Tag } from 'lucide-react';
import { AppImage } from '@/src/components/media/AppImage';
import { useCart } from '@/src/providers/CartContext';
import { formatCurrency } from '@/lib/utils';
import type { DealData } from '@/features/shops/api/shopApi';

export default function DealCard({ deal, shopId }: { deal: DealData; shopId: string }) {
  const { addItem, isAdding } = useCart();
  const [adding, setAdding] = useState(false);
  const firstItem = deal.items[0];
  const dealPrice = Number(deal.dealPrice);
  const retailTotal = deal.items.reduce((total, item) => total + Number(item.variant?.sellingPrice ?? item.menuItem.sellingPrice) * item.quantity, 0);
  const savings = retailTotal - dealPrice;
  const quantity = deal.items.reduce((total, item) => total + item.quantity, 0);
  const hasDealPhoto = Boolean(deal.image?.src || deal.imageUrl);
  const photoItem = deal.items.find(({ menuItem }) => menuItem.image?.src || menuItem.imageUrl)?.menuItem;
  const image = hasDealPhoto ? deal.image : photoItem?.image;
  const imageUrl = hasDealPhoto ? deal.imageUrl : photoItem?.imageUrl;

  async function handleAdd() {
    if (!firstItem) return;
    setAdding(true);
    try {
      await addItem({
        shopId,
        menuItemId: firstItem.menuItem.id,
        quantity: 1,
        dealId: deal.id,
        dealSnapshot: deal.items.map(item => ({
          menuItemId: item.menuItem.id,
          name: item.menuItem.name,
          quantity: item.quantity,
          unitPrice: Number(item.variant?.sellingPrice ?? item.menuItem.sellingPrice),
          variantName: item.variant?.sizeName,
        })),
      });
    } catch {
      // The cart provider surfaces API failures and handles cancellation.
    } finally {
      setAdding(false);
    }
  }

  return (
    <article className="flex min-w-0 flex-col rounded-[22px] border border-border/80 bg-card p-2 shadow-soft transition-colors hover:border-primary/50">
      {(image?.src || imageUrl) && (
        <div className="relative aspect-[2.2] overflow-hidden rounded-[16px] bg-muted">
          <AppImage image={image} alternate={imageUrl} alt={hasDealPhoto ? deal.title : photoItem?.name ?? ''} fill sizes="(min-width: 1024px) 350px, (min-width: 640px) 46vw, 90vw" />
          {savings > 0 && <span className="absolute left-2 top-2 rounded-full bg-secondary px-2.5 py-1 text-xs font-bold text-secondary-foreground">Save {formatCurrency(savings)}</span>}
        </div>
      )}
      <div className="flex flex-1 flex-col px-3 pb-2 pt-3">
        <h3 className="line-clamp-2 text-base font-extrabold leading-tight">{deal.title}</h3>
        {deal.description && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{deal.description}</p>}
        {!image?.src && !imageUrl && savings > 0 && (
          <span className="mt-2 inline-flex items-center gap-1 self-start rounded-full bg-secondary px-2 py-1 text-xs font-bold text-secondary-foreground"><Tag size={12} aria-hidden="true" />Save {formatCurrency(savings)}</span>
        )}
        {quantity > 0 && (
          <details className="group mt-2">
            <summary className="flex min-h-9 w-fit cursor-pointer list-none items-center gap-1.5 rounded-sm text-xs font-bold text-muted-foreground [&::-webkit-details-marker]:hidden">
              {quantity} {quantity === 1 ? 'item' : 'items'} included
              <ChevronDown size={14} className="group-open:rotate-180 motion-safe:transition-transform" aria-hidden="true" />
            </summary>
            <ul className="mb-2 space-y-1 rounded-xl bg-muted p-3 text-xs leading-relaxed">
              {deal.items.map(item => <li key={item.id}>{item.quantity} × {item.menuItem.name}{item.variant ? ' · ' + item.variant.sizeName : ''}</li>)}
            </ul>
          </details>
        )}
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-2">
          <div className="tabular-nums">
            <p className="text-lg font-extrabold leading-tight">{formatCurrency(dealPrice)}</p>
            {savings > 0 && <p className="text-xs text-muted-foreground line-through">{formatCurrency(retailTotal)}</p>}
          </div>
          <button type="button" onClick={() => void handleAdd()} disabled={!firstItem || adding || isAdding} aria-busy={adding}
            className="inline-flex min-h-10 items-center gap-1 rounded-full bg-[#181c2e] px-3 text-xs font-bold text-white transition hover:bg-[#be4e0a] motion-safe:active:scale-95 disabled:opacity-50">
            <Plus size={15} aria-hidden="true" />{adding ? 'Adding…' : 'Add deal'}
          </button>
        </div>
      </div>
    </article>
  );
}
