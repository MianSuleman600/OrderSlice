'use client';

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Leaf, ShieldAlert, X } from 'lucide-react';
import type { MenuItemData, MenuItemIngredient } from '@/features/shops/api/shopApi';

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

export type ResolvedIngredient = {
  id: string;
  name: string;
  nameUr?: string | null;
  imageUrl?: string | null;
  largeImageUrl?: string | null;
  isVeg?: boolean | null;
  icon: IngredientIconKind;
  allergyNote?: string;
};

// Known static catalog slugs under /public/ingredients/<slug>.webp for smart matching
const STATIC_SLUG_MATCHES: Array<{ test: RegExp; slug: string; nameUr: string; isVeg: boolean | null }> = [
  { test: /\bmozzarella\b/i, slug: 'mozzarella-cheese', nameUr: 'موزریلا چیز', isVeg: null },
  { test: /\bcheddar\b|\bcheese\b/i, slug: 'cheddar-cheese', nameUr: 'چیز', isVeg: null },
  { test: /\bpizza\s*sauce\b|\btomato\s*sauce\b|\btomato\b/i, slug: 'tomato', nameUr: 'ٹماٹر', isVeg: true },
  { test: /\bchicken\s*tikka\b|\btikka\b/i, slug: 'chicken-tikka', nameUr: 'چکن تکہ', isVeg: false },
  { test: /\bfajita\b/i, slug: 'chicken-fajita', nameUr: 'چکن فجیتا', isVeg: false },
  { test: /\bmalai\s*boti\b/i, slug: 'malai-boti', nameUr: 'ملائی بوٹی', isVeg: false },
  { test: /\bzinger\b/i, slug: 'zinger-fillet', nameUr: 'زنگر فلے', isVeg: false },
  { test: /\bchicken\s*patty\b|\bchicken\b/i, slug: 'chicken-patty', nameUr: 'چکن', isVeg: false },
  { test: /\bbeef\s*patty\b|\bbeef\b|\bsteak\b/i, slug: 'beef-patty', nameUr: 'بیف پیٹی', isVeg: false },
  { test: /\bpepperoni\b/i, slug: 'beef-pepperoni', nameUr: 'بیف پیپرونی', isVeg: false },
  { test: /\bseekh\b/i, slug: 'seekh-kabab', nameUr: 'سیخ کباب', isVeg: false },
  { test: /\bchapli\b/i, slug: 'chapli-kabab', nameUr: 'چپلی کباب', isVeg: false },
  { test: /\bshami\b/i, slug: 'shami-kabab', nameUr: 'شامی کباب', isVeg: false },
  { test: /\bonion\b|\bpyaz\b/i, slug: 'onion', nameUr: 'پیاز', isVeg: true },
  { test: /\bcapsicum\b|\bshimla\b/i, slug: 'capsicum', nameUr: 'شملہ مرچ', isVeg: true },
  { test: /\bjalapeno\b|\bjalape/i, slug: 'jalapeno', nameUr: 'ہالاپینو', isVeg: true },
  { test: /\bolive/i, slug: 'black-olives', nameUr: 'کالے زیتون', isVeg: true },
  { test: /\bmushroom/i, slug: 'mushroom', nameUr: 'مشروم', isVeg: true },
  { test: /\bgarlic\s*mayo\b|\bgarlic\b/i, slug: 'garlic-mayo', nameUr: 'گارلک مایونیز', isVeg: null },
  { test: /\bmayo/i, slug: 'mayonnaise', nameUr: 'مایونیز', isVeg: null },
  { test: /\bbbq\b/i, slug: 'bbq-sauce', nameUr: 'بار بی کیو ساس', isVeg: null },
  { test: /\bketchup\b/i, slug: 'ketchup', nameUr: 'کیچپ', isVeg: true },
  { test: /\bfries\b/i, slug: 'french-fries', nameUr: 'فرنچ فرائز', isVeg: true },
  { test: /\bbun\b|\bbrioche\b/i, slug: 'burger-bun', nameUr: 'برگر بن', isVeg: null },
  { test: /\bstuffed\s*crust\b/i, slug: 'stuffed-crust', nameUr: 'اسٹفڈ کرسٹ', isVeg: null },
  { test: /\bthin\s*crust\b/i, slug: 'thin-crust', nameUr: 'تھن کرسٹ', isVeg: null },
  { test: /\bcrust\b|\bdough\b|\bpan\b/i, slug: 'pan-crust', nameUr: 'پین کرسٹ', isVeg: null },
  { test: /\begg\b/i, slug: 'fried-egg', nameUr: 'انڈا', isVeg: false },
  { test: /\blettuce\b|\bsalad\b/i, slug: 'lettuce', nameUr: 'سلاد پتے', isVeg: true },
  { test: /\bgreen\s*chill?i\b|\bhari\s*mirch\b/i, slug: 'green-chilli', nameUr: 'ہری مرچ', isVeg: true },
  { test: /\bsweetcorn\b|\bcorn\b/i, slug: 'sweetcorn', nameUr: 'مکئی کے دانے', isVeg: true },
  { test: /\boregano\b/i, slug: 'oregano', nameUr: 'اوریگانو', isVeg: true },
  { test: /\bpineapple\b/i, slug: 'pineapple', nameUr: 'انناس', isVeg: true },
];

const ALLERGEN_RULES: Array<{ test: RegExp; note: string }> = [
  { test: /cheese|mozzarella|cheddar|parmesan|milk|cream|butter|paneer|yogurt|dairy|raita/i, note: 'Dairy' },
  { test: /flour|dough|bun|bread|crust|wheat|pasta|gluten|naan|paratha|tortilla/i, note: 'Gluten' },
  { test: /egg|mayo|mayonnaise/i, note: 'Egg' },
  { test: /peanut|almond|cashew|walnut|pistachio|nut|sesame/i, note: 'Nuts' },
  { test: /shrimp|prawn|fish|crab|seafood|tuna/i, note: 'Seafood' },
  { test: /soy|teriyaki/i, note: 'Soy' },
];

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

function inferAllergen(name: string): string | undefined {
  return ALLERGEN_RULES.find((r) => r.test.test(name))?.note;
}

export function resolveStaticIngredientImage(name: string): {
  imageUrl: string | null;
  largeImageUrl: string | null;
  nameUr: string | null;
  isVeg: boolean | null;
} {
  const matched = STATIC_SLUG_MATCHES.find((m) => m.test.test(name));
  if (!matched) return { imageUrl: null, largeImageUrl: null, nameUr: null, isVeg: null };
  return {
    imageUrl: `/ingredients/${matched.slug}.webp`,
    largeImageUrl: `/ingredients/${matched.slug}@400.webp`,
    nameUr: matched.nameUr,
    isVeg: matched.isVeg,
  };
}

function toLargeIngredientUrl(imageUrl?: string | null, slug?: string | null): string | null {
  if (slug) return `/ingredients/${slug}@400.webp`;
  if (!imageUrl) return null;
  return imageUrl.endsWith('.webp') && !imageUrl.endsWith('@400.webp')
    ? imageUrl.replace(/\.webp$/, '@400.webp')
    : imageUrl;
}

export function resolveItemIngredients(
  item: MenuItemData,
  categoryName?: string | null
): ResolvedIngredient[] {
  const apiIngredients: MenuItemIngredient[] = item.ingredients ?? [];
  if (apiIngredients.length > 0) {
    return apiIngredients.slice(0, 10).map((ing, idx) => {
      const staticMatch = ing.imageUrl ? null : resolveStaticIngredientImage(ing.name);
      const imageUrl = ing.imageUrl ?? staticMatch?.imageUrl ?? null;
      return {
        id: `api-${idx}-${ing.slug ?? ing.name}`,
        name: ing.name,
        nameUr: ing.nameUr ?? staticMatch?.nameUr ?? null,
        imageUrl,
        largeImageUrl: toLargeIngredientUrl(imageUrl, ing.slug),
        isVeg: ing.isVeg ?? staticMatch?.isVeg ?? null,
        icon: inferIcon(ing.name, ing.category),
        allergyNote: inferAllergen(ing.name),
      };
    });
  }

  const textSource = `${item.name} ${item.description ?? ''} ${categoryName ?? ''}`;
  const found: ResolvedIngredient[] = [];
  const seen = new Set<string>();

  for (const entry of STATIC_SLUG_MATCHES) {
    if (entry.test.test(textSource) && !seen.has(entry.slug)) {
      seen.add(entry.slug);
      const displayName = entry.slug
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      found.push({
        id: `txt-${entry.slug}`,
        name: displayName,
        nameUr: entry.nameUr,
        imageUrl: `/ingredients/${entry.slug}.webp`,
        largeImageUrl: `/ingredients/${entry.slug}@400.webp`,
        isVeg: entry.isVeg,
        icon: inferIcon(displayName),
        allergyNote: inferAllergen(displayName),
      });
    }
  }

  if (found.length >= 3) return found.slice(0, 8);

  const lower = textSource.toLowerCase();
  const fallbackSlugs =
    lower.includes('pizza') || lower.includes('calzone')
      ? ['pizza-sauce', 'mozzarella-cheese', 'capsicum', 'onion', 'black-olives']
      : lower.includes('burger') || lower.includes('zinger')
        ? ['chicken-patty', 'burger-bun', 'cheddar-cheese', 'lettuce', 'garlic-mayo']
        : ['chicken-tikka', 'onion', 'tomato', 'green-chilli', 'garlic-mayo'];

  for (const slug of fallbackSlugs) {
    if (!seen.has(slug) && found.length < 5) {
      seen.add(slug);
      const meta = STATIC_SLUG_MATCHES.find((m) => m.slug === slug);
      const label = slug
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      found.push({
        id: `def-${slug}`,
        name: label,
        nameUr: meta?.nameUr ?? null,
        imageUrl: `/ingredients/${slug}.webp`,
        largeImageUrl: `/ingredients/${slug}@400.webp`,
        isVeg: meta?.isVeg ?? null,
        icon: inferIcon(label),
        allergyNote: inferAllergen(label),
      });
    }
  }

  return found;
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

export function IngredientGrid({
  item,
  categoryName,
}: {
  item: MenuItemData;
  categoryName?: string | null;
}) {
  const ingredients = useMemo(
    () => resolveItemIngredients(item, categoryName),
    [item, categoryName]
  );
  const [selected, setSelected] = useState<ResolvedIngredient | null>(null);

  if (ingredients.length === 0) return null;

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

      {/* Horizontal / wrapped image-first badges matching Figma #FFEBE4 circles */}
      <div className="grid grid-cols-4 sm:flex sm:flex-wrap gap-3 sm:gap-4">
        {ingredients.map((ing, idx) => (
          <motion.button
            key={ing.id}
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
              {ing.allergyNote && (
                <span
                  title={`Allergen: ${ing.allergyNote}`}
                  className="absolute top-0.5 right-0.5 h-3 w-3 rounded-full bg-[#FF7622] border-2 border-white"
                />
              )}
            </span>
            <span className="text-[11.5px] font-semibold text-[#181C2E] dark:text-foreground leading-tight line-clamp-1 max-w-[76px]">
              {ing.name}
            </span>
            {ing.nameUr && (
              <span
                dir="rtl"
                lang="ur"
                className="-mt-1 text-[11px] text-[#646982] leading-tight line-clamp-1"
              >
                {ing.nameUr}
              </span>
            )}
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
                {selected.largeImageUrl || selected.imageUrl ? (
                  <img
                    src={selected.largeImageUrl || selected.imageUrl || ''}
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
              {selected.nameUr && (
                <p dir="rtl" lang="ur" className="mt-1 text-[17px] font-semibold text-[#646982]">
                  {selected.nameUr}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {selected.isVeg === true && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[12px] font-bold text-emerald-700">
                    <Leaf className="h-3.5 w-3.5" /> Vegetarian
                  </span>
                )}
                {selected.allergyNote && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-[12px] font-bold text-amber-800">
                    <ShieldAlert className="h-3.5 w-3.5" /> Allergy: {selected.allergyNote}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelected(null)}
                className="mt-6 h-[48px] w-full rounded-[14px] bg-[#FF7622] text-[14px] font-bold text-white shadow-warm"
              >
                Theek hai
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
