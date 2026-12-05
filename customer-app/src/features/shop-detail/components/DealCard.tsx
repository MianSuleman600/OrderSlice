'use client';

import { AppImage } from '@/src/components/media/AppImage';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Tag, ShoppingCart, ChevronDown, Check } from 'lucide-react';
import { useCart } from '@/src/providers/CartContext';
import { cn } from '@/lib/utils';
import type { DealData } from '@/features/shops/api/shopApi';

function formatPrice(value: number) {
  return `Rs ${value.toLocaleString()}`;
}

export default function DealCard({ deal, shopId }: { deal: DealData; shopId: string }) {
  const { addItem, isAdding } = useCart();
  const [expanded, setExpanded] = useState(false);
  const [adding, setAdding] = useState(false);

  const dealPrice = Number(deal.dealPrice);
  const retailTotal = deal.items.reduce((sum, item) => {
    const price = item.variant ? Number(item.variant.sellingPrice) : Number(item.menuItem.sellingPrice);
    return sum + price * item.quantity;
  }, 0);
  const savings = retailTotal - dealPrice;

  const handleAdd = async () => {
    setAdding(true);
    try {
      await addItem({
        shopId,
        menuItemId: deal.items[0]?.menuItem.id ?? '',
        quantity: 1,
        dealId: deal.id,
        // Server prices the deal. dealSnapshot is kept for display/audit only.
        dealSnapshot: deal.items.map((item) => ({
          menuItemId: item.menuItem.id,
          name: item.menuItem.name,
          quantity: item.quantity,
          unitPrice: Number(item.variant?.sellingPrice ?? item.menuItem.sellingPrice),
          variantName: item.variant?.sizeName,
        })),
      });
    } catch { /* user cancelled or error */ }
    setAdding(false);
  };

  return (
    <motion.div
      layout
      className="group relative rounded-2xl border-2 border-primary/20 bg-gradient-to-br from-primary/[0.04] to-transparent p-5 transition-all hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5"
    >
      {/* Badge */}
      <div className="absolute -top-2.5 -right-2.5 z-10 flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-[11px] font-bold text-primary-foreground shadow-md">
        <Tag className="h-3 w-3" />
        Save Rs. {savings.toLocaleString()}
      </div>

      {(deal.image?.src || deal.imageUrl) && (
        <AppImage image={deal.image ?? deal.imageUrl} alt={deal.title} sizes="(min-width: 1024px) 360px, (min-width: 640px) 45vw, 85vw"
          aspectRatio="4/3" className="mb-3 overflow-hidden rounded-xl" />
      )}
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-bold text-foreground">{deal.title}</h3>
          {deal.description && (
            <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{deal.description}</p>
          )}
        </div>
      </div>

      {/* Pricing */}
      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-2xl font-black text-foreground">{formatPrice(dealPrice)}</span>
        <span className="text-sm text-muted-foreground line-through">{formatPrice(retailTotal)}</span>
        <span className="ml-auto text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
          {Math.round((savings / retailTotal) * 100)}% off
        </span>
      </div>

      {/* Items preview */}
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="mt-3 flex w-full items-center gap-2 rounded-xl bg-muted/30 px-3 py-2 text-xs text-muted-foreground transition hover:bg-muted/50"
      >
        <span className="font-medium">{deal.items.reduce((s, i) => s + i.quantity, 0)} items</span>
        <span className="text-muted-foreground/50">·</span>
        <span className="truncate">{deal.items.map((i) => i.menuItem.name).join(', ')}</span>
        <ChevronDown className={cn('ml-auto h-3.5 w-3.5 transition-transform', expanded && 'rotate-180')} />
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-2 space-y-1.5 rounded-xl bg-muted/20 p-3">
              {deal.items.map((item) => (
                <div key={item.id} className="flex items-center gap-2 text-sm">
                  <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span className="font-medium">{item.quantity}x</span>
                  <span className="truncate">{item.menuItem.name}</span>
                  {item.variant && <span className="shrink-0 text-xs text-muted-foreground">({item.variant.sizeName})</span>}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CTA */}
      <button
        type="button"
        onClick={handleAdd}
        disabled={adding || isAdding}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/25 transition-all hover:bg-primary/90 hover:shadow-xl hover:shadow-primary/30 active:scale-[0.98] disabled:opacity-50"
      >
        <ShoppingCart className="h-4 w-4" />
        {adding ? 'Adding...' : 'Add Deal'}
      </button>
    </motion.div>
  );
}