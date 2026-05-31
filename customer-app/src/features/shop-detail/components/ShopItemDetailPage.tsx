'use client';

import { useCallback, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  ImageOff,
  Leaf,
  Minus,
  Plus,
  RefreshCw,
  ShoppingCart,
  Star,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { shopApi, type MenuCategory, type MenuItemData } from '@/features/shops/api/shopApi';
import { useCart } from '@/src/providers/CartContext';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import CustomerFooter from '@/src/layouts/CustomerFooter';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';
import { cn } from '@/lib/utils';
import {
  buildCartNotes,
  findMenuItem,
  getItemDetailContent,
  getOptionGroupsForItem,
  type ItemOptionGroup,
} from '@/src/features/shop-detail/data/shopContent';

const MAX_QUANTITY = 20;

function usesDollarPricing(items: MenuItemData[]): boolean {
  return items.some((item) => item.sellingPrice.includes('.'));
}

function formatPrice(value: number | null | undefined, dollarPricing: boolean): string {
  const amount = Number(value ?? 0);
  return dollarPricing ? `$${amount.toFixed(2)}` : `Rs ${amount.toLocaleString()}`;
}

function getBaseVariant(item: MenuItemData | null) {
  return item?.variants[0] ?? null;
}

function getItemPrice(item: MenuItemData): number {
  const variantPrices = item.variants.map((v) => Number(v.sellingPrice));
  const base = Number(item.sellingPrice ?? 0);
  return variantPrices.length > 0 ? Math.min(...variantPrices) : base;
}

function ImagePlaceholder() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-muted/40 to-muted/10">
      <ImageOff className="h-12 w-12 text-muted-foreground/20" />
      <span className="text-xs font-medium text-muted-foreground/40">No image available</span>
    </div>
  );
}

function RadioOption({
  option,
  active,
  onSelect,
  dollarPricing,
}: {
  option: any;
  active: boolean;
  onSelect: () => void;
  dollarPricing: boolean;
}) {
  return (
    <motion.button
      type="button"
      onClick={onSelect}
      whileTap={{ scale: 0.98 }}
      className={cn(
        'flex items-center justify-between w-full px-4 py-3 rounded-xl border transition-all duration-200 text-left',
        active
          ? 'border-primary bg-primary/5 shadow-sm shadow-primary/10'
          : 'border-border/50 bg-card hover:border-primary/30 hover:bg-muted/20'
      )}
    >
      <div className="flex items-center gap-3">
        <div className={cn(
          'w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all',
          active ? 'border-primary' : 'border-muted-foreground/30'
        )}>
          {active && <div className="w-2.5 h-2.5 rounded-full bg-primary" />}
        </div>
        <span className={cn('text-sm font-medium', active ? 'text-primary' : 'text-foreground')}>
          {option.label}
        </span>
      </div>
      {option.price > 0 && (
        <span className="text-xs font-semibold text-muted-foreground">
          +{formatPrice(option.price, dollarPricing)}
        </span>
      )}
    </motion.button>
  );
}

function CheckboxOption({
  option,
  active,
  onToggle,
  dollarPricing,
}: {
  option: any;
  active: boolean;
  onToggle: () => void;
  dollarPricing: boolean;
}) {
  return (
    <motion.button
      type="button"
      onClick={onToggle}
      whileTap={{ scale: 0.98 }}
      className={cn(
        'flex items-center justify-between w-full px-4 py-3 rounded-xl border transition-all duration-200 text-left',
        active
          ? 'border-primary bg-primary/5 shadow-sm shadow-primary/10'
          : 'border-border/50 bg-card hover:border-primary/30 hover:bg-muted/20'
      )}
    >
      <div className="flex items-center gap-3">
        <div className={cn(
          'w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all',
          active ? 'border-primary bg-primary' : 'border-muted-foreground/30'
        )}>
          {active && <Check className="h-3.5 w-3.5 text-white" />}
        </div>
        <span className={cn('text-sm font-medium', active ? 'text-primary' : 'text-foreground')}>
          {option.label}
        </span>
      </div>
      {option.price > 0 && (
        <span className="text-xs font-semibold text-muted-foreground">
          +{formatPrice(option.price, dollarPricing)}
        </span>
      )}
    </motion.button>
  );
}

function GridPillOption({
  option,
  active,
  onSelect,
  dollarPricing,
  fullWidth = false,
}: {
  option: any;
  active: boolean;
  onSelect: () => void;
  dollarPricing: boolean;
  fullWidth?: boolean;
}) {
  return (
    <motion.button
      type="button"
      onClick={onSelect}
      whileTap={{ scale: 0.95 }}
      className={cn(
        'rounded-xl border-2 px-4 py-3 text-center transition-all duration-200 font-medium text-sm',
        fullWidth ? 'col-span-2' : '',
        active
          ? 'border-primary bg-primary/5 text-primary shadow-sm'
          : 'border-border/40 bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground'
      )}
    >
      {option.price > 0 && fullWidth ? (
        <div className="flex justify-between items-center w-full">
          <span>{option.label}</span>
          <span className="text-xs opacity-70">+{formatPrice(option.price, dollarPricing)}</span>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-0.5">
          <span>{option.label}</span>
          {option.price > 0 && <span className="text-[11px] opacity-70">+{formatPrice(option.price, dollarPricing)}</span>}
        </div>
      )}
    </motion.button>
  );
}

function SpiceLevelSection({
  group,
  selected,
  onSelect,
}: {
  group: ItemOptionGroup;
  selected: string[];
  onSelect: (optionId: string) => void;
}) {
  const options = group.options;
  const currentIndex = Math.max(0, options.findIndex((o) => selected.includes(o.id)));
  const currentLabel = options[currentIndex]?.label ?? 'Medium';
  const heatLevels = ['Mild', 'Medium', 'Hot', 'Extra Hot'];
  const heatColor = ['bg-green-500', 'bg-yellow-500', 'bg-orange-500', 'bg-red-500'];
  const heatIndex = heatLevels.findIndex((h) => currentLabel.toLowerCase().includes(h.toLowerCase()));
  const colorClass = heatIndex >= 0 ? heatColor[heatIndex] : 'bg-primary';

  return (
    <fieldset className="space-y-4">
      <div className="flex items-center justify-between">
        <legend className="text-base font-bold text-foreground">{group.title}</legend>
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-muted/50 text-xs font-bold text-muted-foreground">
          <Flame className={cn('h-3.5 w-3.5', heatIndex >= 2 ? 'text-orange-500' : heatIndex >= 1 ? 'text-yellow-500' : 'text-muted-foreground')} />
          {currentLabel}
        </div>
      </div>
      <div className="relative pt-2 pb-1">
        <input
          type="range"
          min={0}
          max={Math.max(0, options.length - 1)}
          step={1}
          value={currentIndex}
          onChange={(e) => onSelect(options[Number(e.target.value)]?.id ?? options[0].id)}
          className="h-2 w-full cursor-pointer appearance-none rounded-full accent-primary bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          aria-label="Spice level"
        />
        <div className={cn('absolute -bottom-1 left-0 h-2 rounded-full transition-all duration-300', colorClass)} style={{ width: `${(currentIndex / Math.max(1, options.length - 1)) * 100}%`, opacity: 0.3 }} />
        <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground mt-3">
          {options.map((opt, idx) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelect(opt.id)}
              className={cn(
                'px-2 py-0.5 rounded-full transition-all text-[10px]',
                idx === currentIndex ? 'bg-primary/10 text-primary font-bold' : 'text-muted-foreground/60'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </fieldset>
  );
}

function PageSkeleton() {
  return (
    <div className="min-h-screen bg-background">
      <div className="h-14 border-b border-border/40 bg-card" />
      <div className="mx-auto max-w-7xl px-4 md:px-10 py-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-7 lg:col-span-8 space-y-6">
            <div className="w-full aspect-[4/3] md:aspect-[16/9] rounded-2xl bg-muted/60 animate-pulse" />
            <div className="h-10 w-2/3 bg-muted/60 animate-pulse rounded-lg" />
            <div className="h-6 w-full bg-muted/60 animate-pulse rounded-lg" />
            <div className="h-20 w-full bg-muted/60 animate-pulse rounded-xl" />
          </div>
          <div className="md:col-span-5 lg:col-span-4">
            <div className="h-[500px] w-full bg-muted/60 animate-pulse rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

function Toast({ message, type }: { message: string; type: 'success' | 'error' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 50, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.95 }}
      className={cn(
        'fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl px-6 py-3.5 text-sm font-bold text-white shadow-2xl flex items-center gap-3 backdrop-blur-md',
        type === 'success'
          ? 'bg-emerald-600/90 shadow-emerald-500/20'
          : 'bg-destructive/90 shadow-destructive/20'
      )}
    >
      <div className={cn(
        'w-7 h-7 rounded-full flex items-center justify-center',
        type === 'success' ? 'bg-white/20' : 'bg-white/20'
      )}>
        {type === 'success' ? <Check className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
      </div>
      <span>{message}</span>
    </motion.div>
  );
}

export default function ShopItemDetailPage({
  slug,
  itemId,
}: {
  slug: string;
  itemId: string;
}) {
  const router = useRouter();
  const { addItem, isAdding } = useCart();

  const [quantityByItem, setQuantityByItem] = useState<Record<string, number>>({});
  const [selectedOptionsByItem, setSelectedOptionsByItem] = useState<Record<string, Record<string, string[]>>>({});
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [isAddingThisItem, setIsAddingThisItem] = useState(false);
  const [showBenefits, setShowBenefits] = useState(true);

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
  const detailContent = useMemo(() => (item ? getItemDetailContent(item) : {}), [item]);
  const baseVariant = getBaseVariant(item);
  const dollarPricing = usesDollarPricing(item ? [item] : []);

  const optionGroups = useMemo<ItemOptionGroup[]>(() => {
    if (!item) return [];
    const generated = getOptionGroupsForItem(item);
    if (item.variants.length <= 1) return generated;

    const variantGroup: ItemOptionGroup = {
      id: 'built-in-variants',
      title: 'Size',
      subtitle: '',
      selection: 'single',
      kind: 'variant',
      options: item.variants.map((variant, idx) => ({
        id: variant.id,
        label: variant.sizeName || `Option ${idx + 1}`,
        price: idx === 0 ? 0 : Number(variant.sellingPrice) - Number(item.variants[0]?.sellingPrice ?? 0),
        icon: 'meal',
        description: '',
      })),
    };

    return [variantGroup, ...generated];
  }, [item, dollarPricing]);

  const defaultSelections = useMemo(() => {
    const init: Record<string, string[]> = {};
    for (const group of optionGroups) {
      if (group.kind === 'spice' && group.options[1]) {
        init[group.id] = [group.options[1].id];
      } else if (group.selection === 'single' && group.options[0]) {
        init[group.id] = [group.options[0].id];
      }
    }
    return init;
  }, [optionGroups]);

  const quantity = quantityByItem[itemId] ?? 1;
  const selectedOptions = selectedOptionsByItem[itemId] ?? defaultSelections;

  const selectedVariantId = selectedOptions['built-in-variants']?.[0] ?? baseVariant?.id ?? null;
  const chosenVariant = item?.variants.find((v) => v.id === selectedVariantId) ?? baseVariant ?? null;
  const basePrice = Number(chosenVariant?.sellingPrice ?? item?.sellingPrice ?? 0);

  const extrasTotal = useMemo(() => {
    return optionGroups.reduce((sum, group) => {
      if (group.kind === 'spice' || group.kind === 'variant') return sum;
      const selectedIds = selectedOptions[group.id] ?? [];
      return (
        sum +
        group.options
          .filter((opt) => selectedIds.includes(opt.id))
          .reduce((g, opt) => g + opt.price, 0)
      );
    }, 0);
  }, [optionGroups, selectedOptions]);

  const unitPrice = basePrice + extrasTotal;
  const totalPrice = unitPrice * quantity;

  const allItems = useMemo(() => categories.flatMap((c) => c.menuItems), [categories]);

  const relatedItems = useMemo(() => {
    if (!item) return [];
    const relatedIds = detailContent.relatedItemIds ?? [];
    const byId = relatedIds
      .map((id) => allItems.find((c) => c.id === id))
      .filter((c): c is MenuItemData => !!c && c.id !== item.id);

    return byId.length > 0 ? byId.slice(0, 3) : allItems.filter((c) => c.id !== item.id).slice(0, 3);
  }, [allItems, detailContent.relatedItemIds, item]);

  const updateGroupSelection = useCallback(
    (group: ItemOptionGroup, optionId: string) => {
      setSelectedOptionsByItem((prev) => {
        const itemSel = prev[itemId] ?? defaultSelections;
        const cur = itemSel[group.id] ?? [];

        const next =
          group.selection === 'single'
            ? [optionId]
            : cur.includes(optionId)
              ? cur.filter((v) => v !== optionId)
              : [...cur, optionId];

        return { ...prev, [itemId]: { ...itemSel, [group.id]: next } };
      });
    },
    [itemId, defaultSelections],
  );

  const handleSetQuantity = useCallback(
    (value: number) => {
      setQuantityByItem((prev) => ({
        ...prev,
        [itemId]: Math.min(MAX_QUANTITY, Math.max(1, value)),
      }));
    },
    [itemId],
  );

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleAddToCart = async () => {
    if (!item || !shopId || isAddingThisItem) return;

    const noteGroups = optionGroups.filter((g) => g.kind !== 'variant');
    let notes = buildCartNotes(noteGroups, selectedOptions, '') || '';
    if (specialInstructions.trim()) {
      notes = notes ? `${notes} | Note: ${specialInstructions}` : `Note: ${specialInstructions}`;
    }

    setIsAddingThisItem(true);
    try {
      await addItem({
        shopId,
        menuItemId: item.id,
        variantId: chosenVariant?.id,
        name: item.name,
        sizeName: chosenVariant?.sizeName,
        unitPrice,
        quantity,
        notes: notes || undefined,
      });
      showToast(`${item.name} added to cart`, 'success');
      setTimeout(() => router.push(`/shop/${slug}`), 600);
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
        <p className="text-base font-semibold text-foreground">Failed to load menu.</p>
        <button
          type="button"
          onClick={() => { shopQuery.refetch(); menuQuery.refetch(); }}
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          <RefreshCw className="h-4 w-4 mr-2 inline" /> Retry
        </button>
      </div>
    );
  }

  if (!item || !shop) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background px-4">
        <div className="text-center">
          <p className="text-[60px] mb-4">🍽️</p>
          <h1 className="text-2xl font-bold text-foreground">Item not found</h1>
          <Link
            href={`/shop/${slug}`}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground"
          >
            Back to menu
          </Link>
        </div>
      </div>
    );
  }

  const heroImage = detailContent.imageUrl || item.imageUrl || shop.bannerUrl;
  const benefits = detailContent.benefits;

  return (
    <div className="bg-background min-h-screen  flex flex-col">
      <CustomerNavbar />

      <AnimatePresence>
        {toast && <Toast message={toast.message} type={toast.type} />}
      </AnimatePresence>

      <main className="mx-auto w-full max-w-7xl px-4 md:px-10 py-6 flex-grow">
        {/* Back + Shop Name */}
        <div className="flex items-center justify-between mb-6">
          <Link
            href={`/shop/${slug}`}
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors group"
          >
            <div className="w-8 h-8 rounded-full bg-muted/60 flex items-center justify-center group-hover:bg-muted transition-colors">
              <ArrowLeft className="h-4 w-4" />
            </div>
            <span>Back to menu</span>
          </Link>
          <span className="text-xs text-muted-foreground bg-muted/40 px-3 py-1.5 rounded-full font-medium">
            {shop.shopName}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">

          {/* ── Left Column: Visual & Info ── */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-6">

            {/* Hero Image */}
            <div className="relative w-full aspect-[4/3] md:aspect-[16/9] rounded-2xl overflow-hidden bg-muted/20 shadow-lg group">
              {heroImage ? (
                <Image
                  src={heroImage}
                  alt={item.name}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-700"
                  priority
                />
              ) : (
                <ImagePlaceholder />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />

              {/* Badges */}
              <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                {item.itemBadge === 'bestseller' && (
                  <span className="inline-flex items-center gap-1.5 bg-orange-500/90 backdrop-blur-md text-white text-[11px] font-bold px-3 py-1.5 rounded-full shadow-lg border border-white/10">
                    <Flame className="h-3.5 w-3.5" /> Bestseller
                  </span>
                )}
                {item.itemBadge === 'featured' && (
                  <span className="inline-flex items-center gap-1.5 bg-primary/90 backdrop-blur-md text-primary-foreground text-[11px] font-bold px-3 py-1.5 rounded-full shadow-lg border border-white/10">
                    <Star className="h-3.5 w-3.5 fill-current" /> Featured
                  </span>
                )}
                {item.itemBadge === 'new' && (
                  <span className="inline-flex items-center gap-1.5 bg-blue-500/90 backdrop-blur-md text-white text-[11px] font-bold px-3 py-1.5 rounded-full shadow-lg border border-white/10">
                    <Zap className="h-3.5 w-3.5" /> New
                  </span>
                )}
              </div>

              {/* Prep time badge */}
              {item.displayPrepTime && (
                <div className="absolute bottom-4 right-4 bg-black/50 backdrop-blur-md text-white text-[11px] font-medium px-3 py-1.5 rounded-full flex items-center gap-1.5 border border-white/10">
                  <Clock className="h-3.5 w-3.5" /> {item.displayPrepTime} min
                </div>
              )}
            </div>

            {/* Item Name & Description */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {item.isVegetarian && (
                  <span className="inline-flex items-center gap-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-[10px] font-bold px-2 py-0.5 rounded-full">
                    <Leaf className="h-3 w-3" /> Vegetarian
                  </span>
                )}
                {item.isPopular && (
                  <span className="inline-flex items-center gap-1 bg-primary/10 text-primary text-[10px] font-bold px-2 py-0.5 rounded-full">
                    <Star className="h-3 w-3 fill-current" /> Popular
                  </span>
                )}
                {item.hasVariants && (
                  <span className="inline-flex items-center gap-1 bg-muted/60 text-muted-foreground text-[10px] font-bold px-2 py-0.5 rounded-full">
                    Multiple Sizes
                  </span>
                )}
              </div>

              <h1 className="text-3xl md:text-4xl lg:text-5xl font-extrabold text-foreground leading-tight">
                {item.name}
              </h1>

              <p className="text-base md:text-lg text-muted-foreground leading-relaxed max-w-2xl">
                {item.description || 'Freshly prepared to order. Hand-crafted using only the finest ingredients.'}
              </p>
            </div>

            {/* Benefits Section */}
            {benefits && benefits.length > 0 && (
              <div className="rounded-2xl border border-border/40 bg-card p-5">
                <button
                  type="button"
                  onClick={() => setShowBenefits(!showBenefits)}
                  className="flex items-center justify-between w-full text-left"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Zap className="h-4 w-4 text-primary" />
                    </div>
                    <span className="font-bold text-sm text-foreground">What makes it great</span>
                  </div>
                  {showBenefits ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                </button>
                <AnimatePresence initial={false}>
                  {showBenefits && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {benefits.map((b, idx) => (
                          <div key={idx} className="flex items-start gap-3">
                            <div className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center shrink-0 mt-0.5">
                              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            </div>
                            <span className="text-sm text-muted-foreground">{b}</span>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Nutrition / Quick Info */}
            <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
              {item.displayPrepTime && (
                <div className="flex items-center gap-2 bg-muted/30 px-4 py-2 rounded-xl">
                  <Clock className="h-4 w-4 text-primary" />
                  <span className="font-medium">Prep time: <strong className="text-foreground">{item.displayPrepTime} min</strong></span>
                </div>
              )}
              {item.sellingPrice && (
                <div className="flex items-center gap-2 bg-muted/30 px-4 py-2 rounded-xl">
                  <ShoppingCart className="h-4 w-4 text-primary" />
                  <span className="font-medium">Starting from <strong className="text-foreground">{formatPrice(getItemPrice(item), dollarPricing)}</strong></span>
                </div>
              )}
            </div>
          </div>

          {/* ── Right Column: Sticky Config Panel ── */}
          <div className="lg:col-span-5 xl:col-span-4">
            <div className="sticky top-[88px] bg-card border border-border/40 rounded-2xl shadow-lg shadow-black/[0.02] p-6 flex flex-col gap-5 max-h-[calc(100vh-120px)] overflow-y-auto custom-scrollbar">

              {/* Price Header */}
              <div className="flex items-center justify-between pb-4 border-b border-border/30">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">Total Price</p>
                  <p className="text-3xl font-extrabold text-foreground mt-1">{formatPrice(unitPrice, dollarPricing)}</p>
                </div>
                {extrasTotal > 0 && (
                  <span className="text-xs text-muted-foreground bg-muted/50 px-2.5 py-1 rounded-full">
                    +{formatPrice(extrasTotal, dollarPricing)} extras
                  </span>
                )}
              </div>

              {/* Options */}
              <form className="flex flex-col gap-5">
                {optionGroups.map((group) => {
                  if (group.kind === 'spice') {
                    return (
                      <div key={group.id} className="pb-4 border-b border-border/20 last:border-0 last:pb-0">
                        <SpiceLevelSection
                          group={group}
                          selected={selectedOptions[group.id] || []}
                          onSelect={(id) => updateGroupSelection(group, id)}
                        />
                      </div>
                    );
                  }

                  if (group.kind === 'variant') {
                    return (
                      <fieldset key={group.id} className="pb-4 border-b border-border/20 last:border-0 last:pb-0 space-y-3">
                        <legend className="text-base font-bold text-foreground">{group.title}</legend>
                        <div className="flex flex-col gap-2">
                          {group.options.map((opt) => (
                            <RadioOption
                              key={opt.id}
                              option={opt}
                              active={(selectedOptions[group.id] || []).includes(opt.id)}
                              onSelect={() => updateGroupSelection(group, opt.id)}
                              dollarPricing={dollarPricing}
                            />
                          ))}
                        </div>
                      </fieldset>
                    );
                  }

                  if (group.selection === 'single') {
                    return (
                      <fieldset key={group.id} className="pb-4 border-b border-border/20 last:border-0 last:pb-0 space-y-3">
                        <legend className="text-base font-bold text-foreground">{group.title}</legend>
                        <div className="grid grid-cols-2 gap-2">
                          {group.options.map((opt, i) => {
                            const isOddAndLast = group.options.length % 2 !== 0 && i === group.options.length - 1;
                            return (
                              <GridPillOption
                                key={opt.id}
                                option={opt}
                                active={(selectedOptions[group.id] || []).includes(opt.id)}
                                onSelect={() => updateGroupSelection(group, opt.id)}
                                dollarPricing={dollarPricing}
                                fullWidth={isOddAndLast}
                              />
                            );
                          })}
                        </div>
                      </fieldset>
                    );
                  }

                  return (
                    <fieldset key={group.id} className="pb-4 border-b border-border/20 last:border-0 last:pb-0 space-y-3">
                      <legend className="text-base font-bold text-foreground">{group.title}</legend>
                      <div className="flex flex-col gap-2">
                        {group.options.map((opt) => (
                          <CheckboxOption
                            key={opt.id}
                            option={opt}
                            active={(selectedOptions[group.id] || []).includes(opt.id)}
                            onToggle={() => updateGroupSelection(group, opt.id)}
                            dollarPricing={dollarPricing}
                          />
                        ))}
                      </div>
                    </fieldset>
                  );
                })}

                {/* Special Instructions */}
                <div className="pt-1">
                  <label htmlFor="instructions" className="text-sm font-bold text-foreground block mb-2">Special Instructions</label>
                  <textarea
                    id="instructions"
                    rows={2}
                    value={specialInstructions}
                    onChange={(e) => setSpecialInstructions(e.target.value)}
                    placeholder="Add a note (e.g., cut into 8 slices)"
                    className="w-full bg-muted/20 border border-border/40 rounded-xl p-3 text-sm text-foreground placeholder:text-muted-foreground/40 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all resize-none"
                  />
                </div>
              </form>

              {/* Add to Cart */}
              <div className="pt-4 border-t border-border/30 flex flex-col gap-4">
                {/* Quantity Selector */}
                <div className="flex items-center justify-between bg-muted/20 rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => handleSetQuantity(quantity - 1)}
                    disabled={quantity <= 1}
                    className="w-10 h-10 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <motion.span
                    key={quantity}
                    initial={{ scale: 1.3, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="text-lg font-extrabold text-foreground w-10 text-center tabular-nums"
                  >
                    {quantity}
                  </motion.span>
                  <button
                    type="button"
                    onClick={() => handleSetQuantity(quantity + 1)}
                    disabled={quantity >= MAX_QUANTITY}
                    className="w-10 h-10 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <motion.button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={isAddingThisItem}
                  whileTap={{ scale: 0.97 }}
                  className={cn(
                    'w-full py-4 px-6 rounded-xl font-bold text-base flex items-center justify-between transition-all shadow-lg',
                    isAddingThisItem
                      ? 'bg-muted text-muted-foreground cursor-not-allowed'
                      : 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-primary/20 active:shadow-sm'
                  )}
                >
                  <span className="flex items-center gap-2">
                    {isAddingThisItem ? (
                      <>
                        <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}>
                          <RefreshCw className="h-4 w-4" />
                        </motion.div>
                        Adding...
                      </>
                    ) : (
                      <>
                        <ShoppingCart className="h-4 w-4" />
                        Add to Order
                      </>
                    )}
                  </span>
                  <span className="tabular-nums">{formatPrice(totalPrice, dollarPricing)}</span>
                </motion.button>
              </div>
            </div>
          </div>
        </div>

        {/* ── Frequently Bought Together ── */}
        {relatedItems.length > 0 && (
          <section className="mt-16 pt-10 border-t border-border/30">
            <div className="flex items-center gap-3 mb-8">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-900/30">
                <Zap className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-foreground">Frequently Bought Together</h2>
                <p className="text-sm text-muted-foreground">Customers also enjoyed these</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {relatedItems.map((rel, idx) => (
                <motion.div
                  key={rel.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.08 }}
                >
                  <Link
                    href={`/shop/${slug}/item/${rel.id}`}
                    className="flex gap-4 bg-card rounded-xl border border-border/40 hover:border-primary/30 hover:shadow-md transition-all duration-200 p-3 group"
                  >
                    <div className="relative w-24 h-24 rounded-lg overflow-hidden shrink-0 bg-muted/20">
                      {rel.imageUrl ? (
                        <Image src={rel.imageUrl} alt={rel.name} fill className="object-cover group-hover:scale-110 transition-transform duration-300" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <UtensilsCrossed className="h-6 w-6 text-muted-foreground/20" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                      <div>
                        <h4 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors truncate">
                          {rel.name}
                        </h4>
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                          {rel.description || 'Freshly prepared'}
                        </p>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-primary">
                          {formatPrice(getItemPrice(rel), dollarPricing)}
                        </span>
                        <span className="text-xs font-medium text-primary bg-primary/5 px-2 py-1 rounded-full group-hover:bg-primary/10 transition-colors">
                          View <ArrowLeft className="h-3 w-3 inline rotate-180" />
                        </span>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </section>
        )}
      </main>

      <CustomerFooter />
    </div>
  );
}
