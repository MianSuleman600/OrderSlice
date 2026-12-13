'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Leaf, X } from 'lucide-react';
import type { MenuItemIngredient } from '@/features/shops/api/shopApi';

type IngredientIconKind =
  | 'cheese'
  | 'tomato'
  | 'meat'
  | 'onion'
  | 'garlic'
  | 'chili'
  | 'dough'
  | 'salt'
  | 'leaf'
  | 'egg'
  | 'sauce'
  | 'oil';

const ICON_RULES: Array<{ test: RegExp; icon: IngredientIconKind }> = [
  { test: /cheese|mozzarella|cheddar|parmesan|paneer|dairy|cream|butter|milk/i, icon: 'cheese' },
  { test: /tomato|marinara|ketchup|pulp/i, icon: 'tomato' },
  { test: /chicken|beef|meat|patty|steak|pepperoni|sausage|bacon|lamb|mutton|tikka|kebab|zinger|wing|protein|boti|qeema/i, icon: 'meat' },
  { test: /onion|shallot|scallion/i, icon: 'onion' },
  { test: /garlic|ginger/i, icon: 'garlic' },
  { test: /chili|chilli|jalapeno|pepper|spice|masala|paprika|hot|peri|cayenne/i, icon: 'chili' },
  { test: /dough|flour|bun|bread|crust|wheat|tortilla|naan|pita|paratha/i, icon: 'dough' },
  { test: /salt|season|sugar/i, icon: 'salt' },
  { test: /basil|lettuce|spinach|herb|mint|coriander|parsley|olive|mushroom|capsicum|veggie|vegetable|produce|salad/i, icon: 'leaf' },
  { test: /egg|mayo/i, icon: 'egg' },
  { test: /oil|ghee|olive oil/i, icon: 'oil' },
  { test: /sauce|ranch|bbq|dressing|glaze|dip|honey|chutney|raita/i, icon: 'sauce' },
];

function inferIcon(name: string, category?: string): IngredientIconKind {
  const combined = `${name} ${category ?? ''}`;
  return ICON_RULES.find((r) => r.test.test(combined))?.icon ?? 'salt';
}

export function GenericIngredientIcon({
  name,
  className = 'h-6 w-6',
}: {
  name: string;
  className?: string;
}) {
  const kind = inferIcon(name);
  const stroke = '#FB6D3A';
  switch (kind) {
    case 'cheese':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 12 18 5l3 5v8H3v-6Z" />
          <circle cx="8" cy="15" r="1.1" />
          <circle cx="14" cy="14" r="1.3" />
        </svg>
      );
    case 'meat':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14.5 4.5a5 5 0 0 1 5 5c0 3.2-2.6 5.5-6.2 6.8l-3.8 3.8a1.8 1.8 0 0 1-2.6 0l-.5-.5a1.8 1.8 0 0 1 0-2.6l.8-.8-.8-.8a1.8 1.8 0 0 1 0-2.6l.8-.8c1.3-3.6 3.6-6.2 6.8-6.2Z" />
          <circle cx="14.5" cy="9.5" r="1.4" />
        </svg>
      );
    case 'onion':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v3" />
          <path d="M12 6c-3.8 1.8-6 4.8-6 8.2A6 6 0 0 0 12 20a6 6 0 0 0 6-5.8C18 10.8 15.8 7.8 12 6Z" />
        </svg>
      );
    case 'chili':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 4c1 0 2.5.8 3 2" />
          <path d="M16.5 6.5c2 1.5 2 4.8.2 8.2-1.8 3.4-6 5.8-10.7 5.3-1.2-.1-1.6-1.4-.7-2.2 2.5-2.2 4.5-5 5.4-8.3.6-2.2 3.4-4.7 5.8-3Z" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 5c-6 0-12 3.5-12 11a3 3 0 0 0 3 3c7.5 0 11-6 9-14Z" />
          <path d="M6 19c2.5-2.5 6-5.5 11-9" />
        </svg>
      );
  }
}

export function IngredientGrid({ ingredients }: { ingredients: MenuItemIngredient[] }) {
  const [selected, setSelected] = useState<MenuItemIngredient | null>(null);

  if (ingredients.length === 0) {
    return <p className="text-sm text-muted-foreground">This restaurant hasn’t listed ingredients for this dish.</p>;
  }

  return (
    <div className="pt-1">
      <div className="flex items-center justify-between mb-3.5">
        <p className="text-[13px] font-semibold uppercase tracking-wider text-[#32343E] dark:text-foreground">
          INGREDIENTS
        </p>
        <span className="text-[11px] font-medium text-[#646982]">
          Tap any item to zoom
        </span>
      </div>

      <p className="mb-3 text-sm text-muted-foreground">Contact the restaurant for allergen information.</p>
      <div className="grid grid-cols-4 sm:flex sm:flex-wrap gap-3 sm:gap-4">
        {ingredients.map((ing, idx) => (
          <motion.button
            key={ing.slug ?? ing.name}
            type="button"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.22, delay: Math.min(idx * 0.03, 0.2) }}
            whileTap={{ scale: 0.92 }}
            onClick={() => setSelected(ing)}
            className="flex flex-col items-center gap-1.5 text-center group focus:outline-none"
          >
            <span className="relative flex h-[56px] w-[56px] items-center justify-center rounded-full bg-[#FFEBE4] overflow-hidden border border-[#FFDCD0] shadow-xs group-hover:ring-2 group-hover:ring-[#FF7622] transition-all">
              {ing.imageUrl ? (
                <img
                  src={ing.imageUrl}
                  alt={ing.name}
                  width={56}
                  height={56}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              ) : (
                <GenericIngredientIcon name={ing.name} />
              )}
            </span>
            <span className="text-[11.5px] font-semibold text-[#181C2E] dark:text-foreground leading-tight line-clamp-1 max-w-[76px]">
              {ing.name}
            </span>
          </motion.button>
        ))}
      </div>

      {/* Tap-to-Zoom Bottom Sheet (Static WebP only — zero videos) */}
      <AnimatePresence>
        {selected && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelected(null)}
              className="fixed inset-0 bg-[#181C2E]/55 backdrop-blur-[2px]"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={selected.name}
              initial={{ y: '100%', opacity: 0.7 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 30, stiffness: 360 }}
              className="relative z-10 w-full max-w-[400px] rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-card p-6 shadow-2xl text-center"
            >
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close ingredient preview"
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#ECF0F4] text-[#181C2E]"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="mx-auto mt-1 flex h-36 w-36 items-center justify-center overflow-hidden rounded-[24px] bg-[#FFEBE4] border border-[#FFDCD0] shadow-soft">
                {selected.imageUrl ? (
                  <img
                    src={selected.imageUrl}
                    alt={selected.name}
                    width={144}
                    height={144}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <GenericIngredientIcon name={selected.name} className="h-14 w-14" />
                )}
              </div>

              <h4 className="mt-4 font-display text-[20px] font-bold text-[#181C2E] dark:text-foreground">
                {selected.name}
              </h4>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {selected.isVeg === true && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[12px] font-bold text-emerald-700">
                    <Leaf className="h-3.5 w-3.5" /> Vegetarian
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelected(null)}
                className="mt-6 h-[48px] w-full rounded-[14px] bg-[#FF7622] text-[14px] font-bold text-white shadow-warm"
              >
                Got it
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
