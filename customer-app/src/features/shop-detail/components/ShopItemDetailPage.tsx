'use client';

import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AppImage } from '@/src/components/media/AppImage';
import { ReportImage } from '@/src/components/media/ReportImage';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Check, Flame, Leaf, RefreshCw, Share2, Users } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  shopApi,
  type MenuCategory,
  type MenuItemData,
  type MenuItemVariant,
  type ModifierGroup,
} from '@/features/shops/api/shopApi';
import { useCart } from '@/src/providers/CartContext';
import { useLocation } from '@/src/providers/LocationContext';
import { getShopDeliveryMetrics } from '@/src/lib/locationMath';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import CustomerFooter from '@/src/layouts/CustomerFooter';
import { cn, formatCurrency } from '@/lib/utils';
import {
  findMenuItem,
  getItemDetailContent,
} from '@/src/features/shop-detail/data/shopContent';
import {
  GenericIngredientIcon,
  IngredientGrid,
  resolveStaticIngredientImage,
} from '@/src/features/shop-detail/components/IngredientBadges';
import { QUICK_INSTRUCTION_CHIPS } from '@/src/config/instructionChips';
import { UiIcon } from '@/src/components/icons/UiIcon';

const MAX_QUANTITY = 20;
const FAVORITE_ITEMS_KEY = 'os_favorite_items';
const EMPTY_FAVORITES = '[]';

function subscribeFavorites(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  const onEvent = () => callback();
  window.addEventListener('storage', onEvent);
  window.addEventListener('os-favorites-changed', onEvent);
  return () => {
    window.removeEventListener('storage', onEvent);
    window.removeEventListener('os-favorites-changed', onEvent);
  };
}

function getFavoritesSnapshot(): string {
  if (typeof window === 'undefined') return EMPTY_FAVORITES;
  try {
    return localStorage.getItem(FAVORITE_ITEMS_KEY) ?? EMPTY_FAVORITES;
  } catch {
    return EMPTY_FAVORITES;
  }
}

function getBaseVariant(item: MenuItemData | null) {
  return item?.variants[0] ?? null;
}

function getItemPrice(item: MenuItemData): number {
  const variantPrices = item.variants.map((v) => Number(v.sellingPrice));
  const base = Number(item.sellingPrice ?? 0);
  return variantPrices.length > 0 ? Math.min(...variantPrices) : base;
}

function resolveServingMeta(variant: MenuItemVariant): {
  peopleLabel: string;
  peopleCount: number;
  slicesLabel: string | null;
} {
  if (variant.servesPeople || variant.slices) {
    const people = variant.servesPeople ?? 1;
    const peopleLabel = people === 1 ? '1 person' : `${people} people`;
    const slicesLabel = variant.slices ? `${variant.slices} slices` : null;
    return { peopleLabel, peopleCount: people, slicesLabel };
  }

  const label = variant.sizeName.toLowerCase();
  if (/small|personal|10"|8"|single|regular/.test(label)) {
    return { peopleLabel: '1 person', peopleCount: 1, slicesLabel: '4 slices' };
  }
  if (/medium|12"|14"|couple|double/.test(label)) {
    return { peopleLabel: '2 people', peopleCount: 2, slicesLabel: '6 slices' };
  }
  if (/large|family|16"|18"|jumbo|party/.test(label)) {
    return { peopleLabel: '4-5 family', peopleCount: 4, slicesLabel: '8 slices' };
  }
  return { peopleLabel: '1-2 people', peopleCount: 1, slicesLabel: null };
}

function buildDefaultModifiers(item: MenuItemData): Record<string, Set<string>> {
  const initial: Record<string, Set<string>> = {};
  for (const group of item.modifierGroups ?? []) {
    const defaults = group.options.filter((o) => o.isDefault);
    if (defaults.length === 0) continue;
    const capped = defaults.slice(0, Math.max(1, group.maxSelect)).map((o) => o.id);
    if (capped.length > 0) {
      initial[group.id] = new Set(capped);
    }
  }
  return initial;
}

// ─── Modifier Group Section ───────────────────────────────────────────────────

function ModifierGroupSection({
  group,
  selectedOptionIds,
  highlighted,
  sectionRef,
  onToggle,
}: {
  group: ModifierGroup;
  selectedOptionIds: Set<string>;
  highlighted: boolean;
  sectionRef: (el: HTMLFieldSetElement | null) => void;
  onToggle: (groupId: string, optionId: string, maxSelect: number) => void;
}) {
  const isMulti = group.maxSelect > 1;
  const count = selectedOptionIds.size;
  const maxReached = isMulti && count >= group.maxSelect;
  const effectiveMin = group.isRequired ? Math.max(1, group.minSelect) : group.minSelect;

  return (
    <fieldset
      ref={sectionRef}
      className={cn(
        'pb-4 border-b border-border/40 last:border-0 last:pb-0 space-y-2.5 rounded-xl transition-all',
        highlighted && 'ring-2 ring-destructive/70 bg-destructive/5 p-3 -mx-1',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <legend className="text-[13px] font-bold uppercase tracking-wider text-foreground">
            {group.name}
          </legend>
          {(group.isRequired || effectiveMin > 0) && (
            <span className="rounded-full bg-[#FFEBE4] px-2 py-0.5 text-[10px] font-bold text-[#FF7622]">
              Required{effectiveMin > 1 ? ` (min ${effectiveMin})` : ''}
            </span>
          )}
        </div>
        {isMulti && (
          <span
            className={cn(
              'text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-full',
              maxReached ? 'bg-[#FF7622] text-white' : 'bg-[#F0F5FA] text-[#646982]',
            )}
          >
            {count}/{group.maxSelect} chosen
          </span>
        )}
      </div>

      {group.description && (
        <p className="text-xs text-muted-foreground">{group.description}</p>
      )}

      <div className="flex flex-col gap-2">
        {group.options.map((opt) => {
          const active = selectedOptionIds.has(opt.id);
          const disabledByMax = maxReached && !active;
          const adjNum = Number(opt.priceAdjustment);
          const fallbackThumb = !opt.ingredient?.imageUrl
            ? resolveStaticIngredientImage(opt.name).imageUrl
            : null;
          const thumbUrl = opt.ingredient?.imageUrl ?? fallbackThumb;

          return (
            <motion.button
              key={opt.id}
              type="button"
              disabled={disabledByMax}
              whileTap={disabledByMax ? undefined : { scale: 0.985 }}
              onClick={() => onToggle(group.id, opt.id, group.maxSelect)}
              className={cn(
                'flex items-center justify-between w-full px-3 py-2.5 rounded-[14px] border transition-all text-left',
                active
                  ? 'border-[#FF7622] bg-[#FFEBE4]/60 dark:bg-[#FF7622]/15'
                  : disabledByMax
                    ? 'border-border/30 bg-muted/40 opacity-50 cursor-not-allowed'
                    : 'border-border/60 bg-white dark:bg-card hover:border-primary/35',
              )}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={cn(
                    'flex shrink-0 items-center justify-center transition-all',
                    isMulti
                      ? cn(
                          'w-5 h-5 rounded-md border-2',
                          active ? 'border-[#FF7622] bg-[#FF7622]' : 'border-muted-foreground/35',
                        )
                      : cn(
                          'w-5 h-5 rounded-full border-2',
                          active ? 'border-[#FF7622]' : 'border-muted-foreground/35',
                        ),
                  )}
                >
                  {active &&
                    (isMulti ? (
                      <Check className="h-3 w-3 text-white" />
                    ) : (
                      <div className="w-2.5 h-2.5 rounded-full bg-[#FF7622]" />
                    ))}
                </div>

                <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#FFEBE4]">
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={opt.ingredient?.nameEn ?? opt.name}
                      width={32}
                      height={32}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <GenericIngredientIcon name={opt.name} className="h-4 w-4" />
                  )}
                </span>

                <div className="min-w-0">
                  <span
                    className={cn(
                      'block text-sm font-semibold truncate',
                      active ? 'text-[#FF7622]' : 'text-foreground',
                    )}
                  >
                    {opt.name}
                  </span>
                  {opt.ingredient?.nameUr && (
                    <span dir="rtl" lang="ur" className="block text-[11px] text-[#646982] truncate">
                      {opt.ingredient.nameUr}
                    </span>
                  )}
                </div>
              </div>

              {adjNum !== 0 && (
                <span className="text-xs font-bold text-foreground tabular-nums shrink-0 ml-2">
                  {adjNum > 0 ? `+${formatCurrency(adjNum)}` : formatCurrency(adjNum)}
                </span>
              )}
            </motion.button>
          );
        })}
      </div>
    </fieldset>
  );
}

// ─── Skeleton & Toast ─────────────────────────────────────────────────────────

function PageSkeleton() {
  return (
    <div className="min-h-screen bg-background px-5 py-5 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-full bg-[#ECF0F4] animate-pulse" />
        <div className="h-5 w-24 rounded bg-[#ECF0F4] animate-pulse" />
      </div>
      <div className="h-[220px] sm:h-[300px] w-full rounded-[28px] bg-[#FFEBE4] animate-pulse" />
      <div className="h-9 w-44 rounded-full bg-[#ECF0F4] animate-pulse" />
      <div className="h-7 w-2/3 rounded bg-[#ECF0F4] animate-pulse" />
      <div className="flex gap-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-[56px] w-[56px] rounded-full bg-[#FFEBE4] animate-pulse" />
        ))}
      </div>
    </div>
  );
}

function Toast({ message, type }: { message: string; type: 'success' | 'error' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.95 }}
      className={cn(
        'fixed top-6 left-1/2 z-[90] -translate-x-1/2 rounded-full px-5 py-3 text-sm font-bold text-white shadow-xl flex items-center gap-2.5',
        type === 'success' ? 'bg-[#181C2E]' : 'bg-destructive',
      )}
    >
      <span
        className={cn(
          'flex h-6 w-6 items-center justify-center rounded-full',
          type === 'success' ? 'bg-[#FF7622]' : 'bg-white/20',
        )}
      >
        {type === 'success' ? <Check className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
      </span>
      <span>{message}</span>
    </motion.div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ShopItemDetailPage({
  slug,
  itemId,
}: {
  slug: string;
  itemId: string;
}) {
  const router = useRouter();
  const { addItem } = useCart();
  const { location } = useLocation();

  const [quantityByItem, setQuantityByItem] = useState<Record<string, number>>({});
  const [selectedVariantByItem, setSelectedVariantByItem] = useState<Record<string, string>>({});
  const [selectedModifiersByItem, setSelectedModifiersByItem] = useState<Record<string, Record<string, Set<string>>>>({});
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [isAddingThisItem, setIsAddingThisItem] = useState(false);
  const [modifierError, setModifierError] = useState('');
  const [invalidGroupId, setInvalidGroupId] = useState<string | null>(null);

  const groupRefs = useRef<Record<string, HTMLFieldSetElement | null>>({});
  const favoritesRaw = useSyncExternalStore(
    subscribeFavorites,
    getFavoritesSnapshot,
    () => EMPTY_FAVORITES,
  );

  const isFavoriteItem = useMemo(() => {
    try {
      const list = JSON.parse(favoritesRaw);
      return Array.isArray(list) && list.includes(itemId);
    } catch {
      return false;
    }
  }, [favoritesRaw, itemId]);

  const toggleFavoriteItem = () => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(8);
    try {
      const list = JSON.parse(favoritesRaw);
      const arr = Array.isArray(list) ? (list as string[]) : [];
      const updated = isFavoriteItem
        ? arr.filter((id) => id !== itemId)
        : Array.from(new Set([itemId, ...arr]));
      localStorage.setItem(FAVORITE_ITEMS_KEY, JSON.stringify(updated));
      window.dispatchEvent(new Event('os-favorites-changed'));
    } catch {
      // Ignore storage error
    }
  };

  const shopQuery = useQuery({
    queryKey: ['customer-shop-detail', slug],
    queryFn: () => shopApi.getShopBySlug(slug),
    staleTime: 1000 * 60 * 5,
  });

  const shop = shopQuery.data;
  const shopId = shop?.id;

  const menuQuery = useQuery({
    queryKey: ['customer-shop-menu', shopId],
    queryFn: () => shopApi.getShopMenu(shopId!),
    enabled: !!shopId,
    staleTime: 1000 * 60 * 5,
  });

  const menuData = menuQuery.data;
  const categories = useMemo<MenuCategory[]>(
    () => (Array.isArray(menuData?.categories) ? menuData.categories : []),
    [menuData],
  );

  const result = useMemo(() => findMenuItem(categories, itemId), [categories, itemId]);
  const item = result?.item ?? null;
  const currentCategory = result?.category ?? null;
  const detailContent = useMemo(() => (item ? getItemDetailContent(item) : {}), [item]);
  const baseVariant = getBaseVariant(item);

  const selectedModifiers = useMemo(() => {
    if (!item) return {};
    return selectedModifiersByItem[item.id] ?? buildDefaultModifiers(item);
  }, [item, selectedModifiersByItem]);

  const hasMultipleVariants = (item?.variants.length ?? 0) > 1;
  const quantity = quantityByItem[itemId] ?? 1;
  const selectedVariantId = selectedVariantByItem[itemId] ?? baseVariant?.id ?? null;
  const chosenVariant = item?.variants.find((v) => v.id === selectedVariantId) ?? baseVariant ?? null;

  const modifierAdjustment = item
    ? (item.modifierGroups ?? []).reduce((groupSum, group) => {
        const groupSel = selectedModifiers[group.id];
        if (!groupSel) return groupSum;
        return (
          groupSum +
          group.options
            .filter((o) => groupSel.has(o.id))
            .reduce((s, o) => s + Number(o.priceAdjustment), 0)
        );
      }, 0)
    : 0;

  const unitPrice = Number(chosenVariant?.sellingPrice ?? item?.sellingPrice ?? 0) + modifierAdjustment;
  const totalPrice = unitPrice * quantity;

  const rawOriginalPrice = chosenVariant?.originalPrice ?? item?.originalPrice ?? null;
  const originalUnitPrice = rawOriginalPrice != null ? Number(rawOriginalPrice) : null;
  const hasDiscount =
    originalUnitPrice != null && Number.isFinite(originalUnitPrice) && originalUnitPrice > unitPrice;
  const savingsAmount = hasDiscount ? originalUnitPrice - unitPrice : 0;
  const savingsPercent = hasDiscount ? Math.round((savingsAmount / originalUnitPrice) * 100) : 0;

  const allItems = useMemo(() => categories.flatMap((c) => c.menuItems), [categories]);

  const RELATED_CAP = 6;
  const relatedItems = useMemo(() => {
    if (!item) return [];
    const picked: MenuItemData[] = [];
    const seen = new Set<string>([item.id]);
    const add = (candidate?: MenuItemData) => {
      if (!candidate || seen.has(candidate.id) || picked.length >= RELATED_CAP) return;
      seen.add(candidate.id);
      picked.push(candidate);
    };
    for (const id of detailContent.relatedItemIds ?? []) {
      add(allItems.find((c) => c.id === id));
    }
    if (picked.length < RELATED_CAP && currentCategory) {
      for (const candidate of currentCategory.menuItems) add(candidate);
    }
    if (picked.length < RELATED_CAP) {
      for (const candidate of allItems.filter(
        (c) => c.isPopular || c.itemBadge === 'bestseller' || c.itemBadge === 'featured',
      )) {
        add(candidate);
      }
    }
    return picked;
  }, [allItems, currentCategory, detailContent.relatedItemIds, item]);

  const selectVariant = useCallback(
    (variantId: string) => {
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(6);
      setSelectedVariantByItem((prev) => ({ ...prev, [itemId]: variantId }));
    },
    [itemId],
  );

  const handleModifierToggle = useCallback(
    (groupId: string, optionId: string, maxSelect: number) => {
      if (!item) return;
      setModifierError('');
      setInvalidGroupId(null);
      setSelectedModifiersByItem((prev) => {
        const itemMap = prev[item.id] ?? buildDefaultModifiers(item);
        const current = new Set(itemMap[groupId] ?? []);
        if (current.has(optionId)) {
          current.delete(optionId);
        } else {
          if (maxSelect <= 1) {
            current.clear();
            current.add(optionId);
          } else if (current.size < maxSelect) {
            current.add(optionId);
          }
        }
        return { ...prev, [item.id]: { ...itemMap, [groupId]: current } };
      });
    },
    [item],
  );

  const handleSetQuantity = useCallback(
    (value: number) => {
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(6);
      setQuantityByItem((prev) => ({
        ...prev,
        [itemId]: Math.min(MAX_QUANTITY, Math.max(1, value)),
      }));
    },
    [itemId],
  );

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 2800);
  };

  // Toggle instruction quick chip in notes cleanly
  const toggleChip = (chipNote: string) => {
    setSpecialInstructions((prev) => {
      const parts = prev
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const exists = parts.some((p) => p.toLowerCase() === chipNote.toLowerCase());
      const next = exists
        ? parts.filter((p) => p.toLowerCase() !== chipNote.toLowerCase())
        : [...parts, chipNote];
      return next.join(', ');
    });
  };

  const handleShareItem = async () => {
    if (!item || !shop) return;
    const url = typeof window !== 'undefined' ? window.location.href : '';
    const text = `${item.name} (${formatCurrency(unitPrice)}) from ${shop.shopName} — OrderSlice`;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: item.name, text, url });
        return;
      }
    } catch {
      // User dismissed or Web Share unavailable; fall back to WhatsApp
    }
    if (typeof window !== 'undefined') {
      window.open(
        `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`,
        '_blank',
        'noopener,noreferrer',
      );
    }
  };

  // Closed / unavailability state check
  const isShopAccepting = Boolean(shop?.isAcceptingOrders);
  const isShopOpen = shop?.isOpenNow ?? true;
  const shopClosedReason = !shop
    ? null
    : !isShopAccepting
      ? 'This restaurant is not accepting orders right now.'
      : !isShopOpen
        ? 'This restaurant is currently closed.'
        : null;
  const variantUnavailable = Boolean(item?.hasVariants && !chosenVariant);
  const isAddDisabled = Boolean(shopClosedReason || variantUnavailable || isAddingThisItem);

  const selectionSummary = useMemo(() => {
    if (!item) return '';
    const parts: string[] = [];
    if (chosenVariant) parts.push(chosenVariant.sizeName);
    for (const group of item.modifierGroups ?? []) {
      const sel = selectedModifiers[group.id];
      if (!sel || sel.size === 0) continue;
      for (const opt of group.options) {
        if (sel.has(opt.id)) parts.push(opt.name);
      }
    }
    return parts.join(' · ');
  }, [chosenVariant, item, selectedModifiers]);

  const handleAddToCart = async () => {
    if (!item || !shopId || isAddDisabled) return;

    const activeGroups = item.modifierGroups ?? [];
    for (const group of activeGroups) {
      const sel = selectedModifiers[group.id];
      const count = sel?.size ?? 0;
      const effectiveMin = group.isRequired ? Math.max(1, group.minSelect) : group.minSelect;
      if ((group.isRequired || count > 0) && count < effectiveMin) {
        setInvalidGroupId(group.id);
        setModifierError(`Please select at least ${effectiveMin} option(s) for "${group.name}"`);
        groupRefs.current[group.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      if (count > group.maxSelect) {
        setInvalidGroupId(group.id);
        setModifierError(`"${group.name}" allows at most ${group.maxSelect} selection(s)`);
        groupRefs.current[group.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }
    setInvalidGroupId(null);
    setModifierError('');

    const modifierSelections: Array<{ groupId: string; optionId: string }> = [];
    for (const group of activeGroups) {
      const sel = selectedModifiers[group.id];
      if (sel) {
        for (const optionId of sel) {
          modifierSelections.push({ groupId: group.id, optionId });
        }
      }
    }

    const notes = specialInstructions.trim() || undefined;
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(14);

    setIsAddingThisItem(true);
    try {
      await addItem({
        shopId,
        menuItemId: item.id,
        variantId: chosenVariant?.id,
        quantity,
        notes,
        selectedModifiers: modifierSelections.length > 0 ? modifierSelections : undefined,
      });
      showToast(`${item.name} added to cart`, 'success');
      setTimeout(() => router.push(`/shop/${slug}`), 550);
    } catch {
      showToast('Failed to add item. Please try again.', 'error');
      setIsAddingThisItem(false);
    }
  };

  if (shopQuery.isLoading || menuQuery.isLoading) return <PageSkeleton />;

  if (shopQuery.isError || menuQuery.isError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4">
        <AlertCircle className="h-10 w-10 text-destructive" />
        <p className="text-base font-bold text-foreground">Failed to load dish details.</p>
        <button
          type="button"
          onClick={() => {
            shopQuery.refetch();
            menuQuery.refetch();
          }}
          className="rounded-full bg-[#FF7622] px-6 py-2.5 text-sm font-bold text-white shadow-warm"
        >
          <RefreshCw className="h-4 w-4 mr-2 inline" /> Retry
        </button>
      </div>
    );
  }

  if (!item || !shop) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background px-4 text-center">
        <h1 className="font-display text-2xl font-bold text-foreground">Item not found</h1>
        <Link
          href={`/shop/${slug}`}
          className="rounded-full bg-[#FF7622] px-6 py-3 text-sm font-bold text-white shadow-warm"
        >
          Back to Menu
        </Link>
      </div>
    );
  }

  const metrics = getShopDeliveryMetrics(location, {
    profile: { city: shop.city },
    settings: shop.settings,
  });
  const deliveryLabel = (location?.zoneId || metrics.distanceKm !== null) && metrics.withinRadius && metrics.deliveryFee !== null
    ? metrics.deliveryFee === 0 ? 'Free delivery' : formatCurrency(metrics.deliveryFee)
    : null;
  const prepMinutes = item.displayPrepTime ?? shop.settings?.avgPrepTimeMins;
  const prepTimeLabel = prepMinutes != null && prepMinutes > 0 ? `${prepMinutes} min prep` : null;
  const spiceLevel = Math.min(3, Math.max(0, item.spiceLevel ?? 0));
  const showChips = shop.settings?.showInstructionChips ?? true;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="hidden lg:block">
        <CustomerNavbar />
      </div>

      <AnimatePresence>{toast && <Toast message={toast.message} type={toast.type} />}</AnimatePresence>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 bg-background/95 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 pt-4 pb-2">
          <div className="flex items-center gap-3.5">
            <Link href={`/shop/${slug}`} aria-label="Back to restaurant">
              <motion.span
                whileTap={{ scale: 0.9 }}
                className="flex h-[45px] w-[45px] items-center justify-center rounded-full bg-[#ECF0F4] text-[#181C2E]"
              >
                <UiIcon name="back" className="h-5 w-5" />
              </motion.span>
            </Link>
            <h1 className="font-display text-[17px] font-normal text-[#181C2E] dark:text-foreground">
              Details
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShareItem}
              aria-label="Share dish"
              className="flex h-[40px] w-[40px] items-center justify-center rounded-full bg-[#ECF0F4] text-[#181C2E] hover:bg-[#E2E7EE] transition"
            >
              <Share2 className="h-4 w-4" />
            </button>
            <ReportImage assetId={item.image?.assetId} />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-grow px-5 pt-2 pb-48 lg:px-10 lg:py-8">
        {shopClosedReason && (
          <div
            role="status"
            className="mb-4 flex items-center gap-3 rounded-[16px] bg-amber-50 border border-amber-200 px-4 py-3 text-[13px] font-semibold text-amber-900"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>{shopClosedReason}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10">
          {/* Left Column */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            {/* Warm Peach/Orange Hero Backdrop Card */}
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="relative h-[205px] sm:h-[280px] lg:h-[340px] w-full overflow-hidden rounded-[28px] bg-gradient-to-br from-[#FFE0B5] via-[#FFC58A] to-[#FF9B49] shadow-[0_14px_34px_rgba(255,155,73,0.28)] group"
            >
              <AppImage
                image={detailContent.imageUrl}
                alternate={item.image ?? item.imageUrl}
                alt={item.name}
                fill
                sizes="(min-width: 1024px) 55vw, calc(100vw - 40px)"
                imageClassName="object-cover group-hover:scale-105 transition-transform duration-700"
                priority
                fallbackLabel={item.name}
              />

              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent" />

              <div className="absolute top-3.5 left-3.5 flex flex-wrap gap-2">
                {item.itemBadge === 'bestseller' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FF7622] px-3 py-1 text-[11px] font-bold text-white shadow">
                    <Flame className="h-3 w-3" /> Bestseller
                  </span>
                )}
                {item.isVegetarian && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/95 px-3 py-1 text-[11px] font-bold text-white shadow">
                    <Leaf className="h-3 w-3" /> Veg
                  </span>
                )}
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.82 }}
                onClick={toggleFavoriteItem}
                aria-label={isFavoriteItem ? 'Remove from favorite dishes' : 'Save dish'}
                className="absolute bottom-3.5 right-3.5 z-10 flex h-[40px] w-[40px] items-center justify-center rounded-full bg-white/30 backdrop-blur-md text-white shadow-sm hover:bg-white/45 transition"
              >
                <UiIcon
                  name="heart"
                  filled={isFavoriteItem}
                  className={cn(
                    'h-[18px] w-[18px] transition-colors',
                    isFavoriteItem ? 'text-[#FF2E54]' : 'text-white',
                  )}
                />
              </motion.button>
            </motion.div>

            {/* Restaurant Pill + Desktop Share */}
            <div className="flex items-center justify-between gap-3">
              <Link
                href={`/shop/${slug}`}
                className="inline-flex items-center gap-2.5 rounded-full border border-[#E9EBEF] dark:border-border bg-white dark:bg-card px-4 py-2 shadow-xs hover:border-[#FF7622]/45 transition"
              >
                <span className="relative flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#FFEBE4] text-[11px] font-extrabold text-[#FF7622]">
                  {shop.logo || shop.logoUrl ? (
                    <AppImage
                      image={shop.logo ?? shop.logoUrl}
                      alt={shop.shopName}
                      fill
                      sizes="24px"
                      fallback="shop"
                    />
                  ) : (
                    shop.shopName.charAt(0).toUpperCase()
                  )}
                </span>
                <span className="text-[14px] font-normal text-[#181C2E] dark:text-foreground">
                  {shop.shopName}
                </span>
              </Link>

              <button
                type="button"
                onClick={handleShareItem}
                className="hidden lg:inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-[13px] font-semibold text-foreground hover:border-[#FF7622]/45 transition"
              >
                <Share2 className="h-4 w-4 text-[#FF7622]" /> Share Dish
              </button>
            </div>

            {/* Dish Name (EN + UR) + Spice Level + Description + Delivery Row */}
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-[22px] sm:text-[26px] font-bold text-[#181C2E] dark:text-foreground leading-snug">
                  {item.name}
                </h2>
                {item.nameUr && (
                  <p dir="rtl" lang="ur" className="text-[19px] font-semibold text-[#646982]">
                    {item.nameUr}
                  </p>
                )}
              </div>

              <p className="mt-2 text-[14px] leading-relaxed text-[#A0A5BA] max-w-2xl">
                {item.description ||
                  'Freshly prepared to order with quality ingredients and signature OrderSlice flavors.'}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-5 text-[14px] text-[#181C2E] dark:text-foreground">
                <span className="inline-flex items-center gap-1.5 font-bold">
                  <UiIcon name="star" className="h-[18px] w-[18px] text-[#FF7622]" />
                  <span>{shop.avgRating > 0 ? shop.avgRating.toFixed(1) : '4.8'}</span>
                </span>
                {deliveryLabel && <span className="inline-flex items-center gap-1.5 font-normal">
                  <UiIcon name="car" className="h-[18px] w-[18px] text-[#FF7622]" />
                  <span>{deliveryLabel}</span>
                </span>}
                {prepTimeLabel && <span className="inline-flex items-center gap-1.5 font-normal">
                  <UiIcon name="watch" className="h-[18px] w-[18px] text-[#FF7622]" />
                  <span>{prepTimeLabel}</span>
                </span>}
                {spiceLevel > 0 && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[12px] font-bold text-red-600"
                    title={`Spice level ${spiceLevel} of 3`}
                  >
                    {Array.from({ length: spiceLevel }).map((_, i) => (
                      <Flame key={i} className="h-3.5 w-3.5 fill-red-500 text-red-500" />
                    ))}
                    <span className="ml-0.5">
                      {spiceLevel === 1 ? 'Mild' : spiceLevel === 2 ? 'Medium' : 'Spicy'}
                    </span>
                  </span>
                )}
              </div>
            </div>

            {/* Serving Size Selector with People Icons + Inch Size Secondary Text */}
            {hasMultipleVariants && item && (
              <div className="pt-1">
                <p className="text-[13px] font-semibold uppercase tracking-wider text-[#32343E] dark:text-muted-foreground mb-3">
                  SIZE &amp; SERVINGS:
                </p>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5">
                  {item.variants.map((variant) => {
                    const active = selectedVariantId === variant.id;
                    const serving = resolveServingMeta(variant);
                    return (
                      <motion.button
                        key={variant.id}
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={() => selectVariant(variant.id)}
                        className={cn(
                          'flex items-center gap-3 rounded-[18px] px-3.5 py-2.5 text-left border transition-all',
                          active
                            ? 'bg-[#FF7622] border-[#FF7622] text-white shadow-[0_8px_18px_rgba(255,118,34,0.3)]'
                            : 'bg-[#F0F5FA] border-transparent text-[#121223] hover:bg-[#E4EBF2]',
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                            active ? 'bg-white/20 text-white' : 'bg-white text-[#FF7622]',
                          )}
                        >
                          <Users className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <span className="block text-[13px] font-bold leading-tight truncate">
                            {serving.peopleLabel}
                          </span>
                          <span
                            className={cn(
                              'block text-[11px] truncate mt-0.5',
                              active ? 'text-white/85' : 'text-[#646982]',
                            )}
                          >
                            {[serving.slicesLabel, variant.sizeName].filter(Boolean).join(' · ')}
                          </span>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* SIGNATURE INGREDIENTS GRID */}
            <IngredientGrid item={item} categoryName={currentCategory?.name} />

            {/* Modifier Groups + Quick Instruction Chips + Notes */}
            <div className="space-y-4 rounded-[22px] bg-[#FAFAFA] dark:bg-card border border-[#F0F2F6] dark:border-border/60 p-4 sm:p-5">
              {(item.modifierGroups ?? []).map((group) => (
                <ModifierGroupSection
                  key={group.id}
                  group={group}
                  selectedOptionIds={selectedModifiers[group.id] ?? new Set()}
                  highlighted={invalidGroupId === group.id}
                  sectionRef={(el) => {
                    groupRefs.current[group.id] = el;
                  }}
                  onToggle={handleModifierToggle}
                />
              ))}

              {modifierError && (
                <p role="alert" className="text-xs font-semibold text-destructive flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {modifierError}
                </p>
              )}

              <div>
                <label
                  htmlFor="instructions"
                  className="text-[12.5px] font-bold uppercase tracking-wider text-[#32343E] dark:text-foreground block mb-2"
                >
                  Special Instructions
                </label>

                {showChips && (
                  <div className="flex flex-wrap gap-2 mb-2.5">
                    {QUICK_INSTRUCTION_CHIPS.map((chip) => {
                      const active = specialInstructions
                        .toLowerCase()
                        .includes(chip.noteText.toLowerCase());
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          onClick={() => toggleChip(chip.noteText)}
                          className={cn(
                            'rounded-full px-3 py-1.5 text-[12px] font-semibold border transition-all active:scale-95',
                            active
                              ? 'bg-[#FF7622] border-[#FF7622] text-white shadow-xs'
                              : 'bg-white border-[#E4EBF2] text-[#181C2E] hover:border-[#FF7622]/45',
                          )}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                <textarea
                  id="instructions"
                  rows={2}
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="Add a note (e.g., extra sauce, cut into 8 slices)"
                  className="w-full rounded-[14px] bg-white dark:bg-input border border-[#ECEFF4] dark:border-border p-3 text-[14px] text-foreground placeholder:text-[#A0A5BA] focus:border-[#FF7622] focus:outline-none transition resize-none"
                />
              </div>
            </div>
          </div>

          {/* Right Column / Sticky #F0F5FA Bottom Tray */}
          <div className="lg:col-span-5">
            <div className="fixed inset-x-0 bottom-0 z-40 rounded-t-[24px] bg-[#F0F5FA] dark:bg-card/95 backdrop-blur-lg border-t border-[#E4EBF2] dark:border-border/60 px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[0_-10px_34px_rgba(24,28,46,0.1)] lg:sticky lg:top-[96px] lg:rounded-[26px] lg:border lg:p-6">
              {selectionSummary && (
                <p className="mb-2.5 truncate text-[12px] font-semibold text-[#646982]">
                  {selectionSummary}
                </p>
              )}

              {/* Large Clear Price + Dark Navy Pill Stepper (#121223) */}
              <div className="flex items-center justify-between gap-4 mb-3.5">
                <div>
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="font-display text-[28px] font-extrabold text-[#181C2E] dark:text-foreground tabular-nums">
                      {formatCurrency(totalPrice)}
                    </span>
                    {hasDiscount && originalUnitPrice != null && (
                      <span className="text-sm font-semibold text-[#A0A5BA] line-through">
                        {formatCurrency(originalUnitPrice * quantity)}
                      </span>
                    )}
                  </div>
                  {hasDiscount && (
                    <span className="inline-block text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      Save {savingsPercent}% ({formatCurrency(savingsAmount * quantity)})
                    </span>
                  )}
                </div>

                <div className="flex h-[48px] items-center gap-3.5 rounded-full bg-[#121223] px-3 text-white shadow-md">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.85 }}
                    onClick={() => handleSetQuantity(quantity - 1)}
                    disabled={quantity <= 1}
                    aria-label="Decrease quantity"
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-white/18 text-white transition hover:bg-white/30 disabled:opacity-35"
                  >
                    <UiIcon name="minus" className="h-3.5 w-3.5" />
                  </motion.button>

                  <motion.span
                    key={quantity}
                    initial={{ scale: 1.25, opacity: 0.6 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="min-w-[20px] text-center font-display text-[16px] font-bold tabular-nums"
                  >
                    {quantity}
                  </motion.span>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.85 }}
                    onClick={() => handleSetQuantity(quantity + 1)}
                    disabled={quantity >= MAX_QUANTITY}
                    aria-label="Increase quantity"
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-white/18 text-white transition hover:bg-white/30 disabled:opacity-35"
                  >
                    <UiIcon name="plus" className="h-3.5 w-3.5" />
                  </motion.button>
                </div>
              </div>

              {/* Large Clear CTA Button (+ & bag icon + live total) */}
              <motion.button
                type="button"
                onClick={handleAddToCart}
                disabled={isAddDisabled}
                whileTap={isAddDisabled ? undefined : { scale: 0.97 }}
                className={cn(
                  'w-full h-[58px] rounded-[14px] font-display text-[15px] font-bold uppercase tracking-wider flex items-center justify-center gap-2.5 transition-all',
                  isAddDisabled
                    ? 'bg-border text-muted-foreground cursor-not-allowed'
                    : 'bg-[#FF7622] text-white shadow-warm hover:bg-[#e86717]',
                )}
              >
                {isAddingThisItem ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Adding to Cart...
                  </>
                ) : shopClosedReason ? (
                  'Unavailable'
                ) : (
                  <>
                    <UiIcon name="plus" className="h-4 w-4" />
                    <UiIcon name="bag" className="h-4 w-4" />
                    <span>Add · {formatCurrency(totalPrice)}</span>
                  </>
                )}
              </motion.button>
            </div>
          </div>
        </div>

        {/* Frequently Bought Together */}
        {relatedItems.length > 0 && (
          <section className="mt-12 pt-8 border-t border-border/50">
            <h3 className="font-display text-[19px] font-bold text-[#181C2E] dark:text-foreground mb-4">
              Frequently Bought Together
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
              {relatedItems.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/shop/${slug}/item/${rel.id}`}
                  className="group rounded-[20px] bg-white dark:bg-card border border-[#F0F2F6] dark:border-border/60 p-2.5 shadow-xs hover:border-[#FF7622]/40 transition"
                >
                  <div className="relative h-28 w-full overflow-hidden rounded-[14px] bg-[#FFEBE4]">
                    <AppImage
                      image={rel.image ?? rel.imageUrl}
                      alt={rel.name}
                      fill
                      sizes="180px"
                      imageClassName="group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="mt-2 px-1">
                    <p className="font-display text-[14px] font-bold text-[#181C2E] dark:text-foreground truncate">
                      {rel.name}
                    </p>
                    {rel.nameUr && (
                      <p dir="rtl" lang="ur" className="text-[12px] text-[#646982] truncate">
                        {rel.nameUr}
                      </p>
                    )}
                    <p className="mt-0.5 text-[13px] font-extrabold text-[#FF7622] tabular-nums">
                      {formatCurrency(getItemPrice(rel))}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <div className="hidden lg:block">
        <CustomerFooter />
      </div>
    </div>
  );
}
