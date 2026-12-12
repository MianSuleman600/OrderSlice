'use client';

import { Suspense, useCallback, useMemo, useRef, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { Dialog } from 'radix-ui';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  AlertCircle, ArrowLeft, CheckCircle2, ChevronRight, Clock, CreditCard, FileText,
  MapPin, Minus, Package, Plus, ShoppingBag, Smartphone, Store, Trash2, X, Wallet, Landmark, Undo2,
} from 'lucide-react';
import { useCart } from '@/src/providers/CartContext';
import { useAddresses } from '@/features/profile/hooks/useAddresses';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { useLocation } from '@/src/providers/LocationContext';
import { usePlaceOrder } from '@/features/orders/hooks/useOrders';
import { useLoyaltyBalance } from '@/features/loyalty/hooks/useLoyalty';
import type { OrderType, PaymentType } from '@/features/orders/types';
import TablePicker from '@/features/tables/components/TablePicker';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import CustomerFooter from '@/src/layouts/CustomerFooter';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';
import MobilePageHeader from '@/src/components/MobilePageHeader';
import RequireAuth from '@/src/components/RequireAuth';
import EmptyState from '@/src/components/EmptyState';
import { cn, formatCurrency } from '@/lib/utils';
import { isValidPakistaniMobile, normalizePakistaniMobileInput, toLocalPakistaniMobile } from '@/src/lib/phone';
import apiClient from '@/lib/apiClient';
import { getDefaultPaymentMethod } from '@/src/lib/defaultPayment';
import { useOnlineStatus } from '@/src/hooks/useOnlineStatus';

// ─── Constants ─────────────────────────────────────────────────────────────────

const ORDER_TYPES: { key: OrderType; label: string; caption: string; icon: typeof Package }[] = [
  { key: 'delivery', label: 'Delivery', caption: 'Delivered to your address', icon: MapPin },
  { key: 'takeaway', label: 'Takeaway', caption: 'Pick up from the shop', icon: Package },
  { key: 'dine_in', label: 'Dine In', caption: 'Eat at the restaurant', icon: Clock },
];

// Dark-mode-safe brand colours: use /10 alpha tints + explicit dark: variants
const PAYMENT_BRAND: Record<string, {
  label: string; caption: string; icon: typeof CreditCard;
  activeBg: string; activeBorder: string; activeText: string;
  badgeBg: string; badgeText: string;
}> = {
  cash: {
    label: 'Cash on Delivery',
    caption: 'Pay when you receive',
    icon: Wallet,
    activeBg: 'bg-amber-500/10 dark:bg-amber-400/10',
    activeBorder: 'border-amber-500',
    activeText: 'text-amber-700 dark:text-amber-400',
    badgeBg: 'bg-amber-500',
    badgeText: 'text-white',
  },
  jazzcash: {
    label: 'JazzCash',
    caption: 'Pay with JazzCash wallet',
    icon: Landmark,
    activeBg: 'bg-red-500/10 dark:bg-red-400/10',
    activeBorder: 'border-red-500',
    activeText: 'text-red-700 dark:text-red-400',
    badgeBg: 'bg-red-500',
    badgeText: 'text-white',
  },
  easypaisa: {
    label: 'EasyPaisa',
    caption: 'Pay with EasyPaisa account',
    icon: Landmark,
    activeBg: 'bg-green-500/10 dark:bg-green-400/10',
    activeBorder: 'border-green-500',
    activeText: 'text-green-700 dark:text-green-400',
    badgeBg: 'bg-green-500',
    badgeText: 'text-white',
  },
};

const ALL_PAYMENT_TYPES: { key: PaymentType; label: string; caption: string; icon: typeof CreditCard }[] = [
  { key: 'cash', label: PAYMENT_BRAND.cash.label, caption: PAYMENT_BRAND.cash.caption, icon: PAYMENT_BRAND.cash.icon },
  { key: 'jazzcash', label: PAYMENT_BRAND.jazzcash.label, caption: PAYMENT_BRAND.jazzcash.caption, icon: PAYMENT_BRAND.jazzcash.icon },
  { key: 'easypaisa', label: PAYMENT_BRAND.easypaisa.label, caption: PAYMENT_BRAND.easypaisa.caption, icon: PAYMENT_BRAND.easypaisa.icon },
];

function normalizeEnabledPaymentMethods(value: unknown): string[] {
  const allGateways = ['jazzcash', 'easypaisa'];
  if (!Array.isArray(value)) return ['cash'];
  const result: string[] = [];
  for (const method of value) {
    if (typeof method !== 'string') continue;
    if (method === 'cash') { result.push('cash'); }
    else if (method === 'online') { result.push(...allGateways); }
    else if (allGateways.includes(method)) { result.push(method); }
  }
  return result.length > 0 ? [...new Set(result)] : ['cash'];
}

function getAvailablePaymentTypes(
  settings: unknown,
  gatewayAvailability: Record<string, boolean>,
): typeof ALL_PAYMENT_TYPES {
  const enabled = normalizeEnabledPaymentMethods(settings);
  return ALL_PAYMENT_TYPES.filter((pt) => {
    if (!enabled.includes(pt.key)) return false;
    if (pt.key === 'jazzcash' && gatewayAvailability.jazzcash === false) return false;
    if (pt.key === 'easypaisa' && gatewayAvailability.easypaisa === false) return false;
    return true;
  });
}

// ─── Cart Item Row ─────────────────────────────────────────────────────────────

type CartItemType = {
  id: string; name: string; sizeName?: string | null; notes?: string | null;
  unitPrice: string | number; quantity: number;
  selectedModifiers?: Array<{ optionName?: string; name?: string; priceAdjustment?: number }> | null;
};

function CartItemRow({ item, onUpdateQty, onRemove, isUpdating }: {
  item: CartItemType;
  onUpdateQty: (id: string, qty: number) => void;
  onRemove: (id: string) => void;
  isUpdating?: boolean;
}) {
  const isPending = item.unitPrice === '' || item.unitPrice == null;
  const lineTotal = Number(item.unitPrice) * item.quantity;

  // Undo state — when qty reaches 1 and user taps "−", we delay deletion 3 s
  const [pendingRemove, setPendingRemove] = useState(false);
  const removeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearRemoveTimer = () => {
    if (removeTimer.current) {
      clearTimeout(removeTimer.current);
      removeTimer.current = null;
    }
  };

  // Clean up on unmount
  useEffect(() => () => clearRemoveTimer(), []);

  const handleDecrement = () => {
    if (item.quantity > 1) {
      onUpdateQty(item.id, item.quantity - 1);
      return;
    }
    // qty === 1 → start pending-remove countdown
    setPendingRemove(true);
    removeTimer.current = setTimeout(() => {
      onRemove(item.id);
    }, 3000);
  };

  const handleUndo = () => {
    clearRemoveTimer();
    setPendingRemove(false);
  };

  if (pendingRemove) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3">
        <p className="text-sm font-medium text-foreground">
          <span className="font-semibold">{item.name}</span> removed
        </p>
        <button
          type="button"
          onClick={handleUndo}
          className="flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground transition hover:bg-muted"
        >
          <Undo2 className="h-3.5 w-3.5" />
          Undo
        </button>
      </div>
    );
  }

  return (
    <div className={cn('rounded-xl border border-border bg-card p-4 transition-opacity', (isUpdating || isPending) && 'opacity-60')}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">{item.name || 'Adding…'}</p>
          {item.sizeName && (
            <p className="mt-0.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">{item.sizeName}</p>
          )}
          {Array.isArray(item.selectedModifiers) && item.selectedModifiers.length > 0 && (
            <p className="mt-0.5 text-xs text-[#FF7622] font-medium">
              + {item.selectedModifiers.map((m) => m.optionName || m.name).filter(Boolean).join(', ')}
            </p>
          )}
          {item.notes && (
            <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{item.notes}</p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            {isPending ? '—' : `Rs. ${Number(item.unitPrice).toLocaleString()} each`}
          </p>
        </div>
        <p className="shrink-0 text-sm font-bold text-foreground">
          {isPending ? '—' : `Rs. ${lineTotal.toLocaleString()}`}
        </p>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/30 p-0.5">
          <button
            type="button"
            onClick={handleDecrement}
            aria-label={item.quantity === 1 ? `Remove ${item.name}` : `Decrease quantity`}
            className="flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground transition hover:bg-card hover:text-destructive"
          >
            {item.quantity === 1 ? <Trash2 className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
          </button>
          <span className="flex h-11 w-11 items-center justify-center text-sm font-bold text-foreground">{item.quantity}</span>
          <button
            type="button"
            onClick={() => onUpdateQty(item.id, item.quantity + 1)}
            disabled={item.quantity >= 20}
            aria-label={`Increase quantity of ${item.name}`}
            className="flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground transition hover:bg-card hover:text-foreground disabled:opacity-30"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Skeleton ──────────────────────────────────────────────────────────────────

function CartSkeleton() {
  return (
    <div className="space-y-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}

// ─── Main CartContent ──────────────────────────────────────────────────────────

function CartContent() {
  const searchParams = useSearchParams();
  const {
    cart, cartCount, cartTotal, updateItemQty, removeItem, clearCart, isLoading: cartLoading,
  } = useCart();
  const { data: addresses } = useAddresses();
  const { user } = useCustomer();
  const { selectedAddress, selectAddress } = useLocation();
  const placeOrder = usePlaceOrder();

  const isOnline = useOnlineStatus();
  const [showCheckout, setShowCheckout] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [orderType, setOrderType] = useState<OrderType>(() => searchParams.get('fulfillment') === 'takeaway' ? 'takeaway' : 'delivery');
  const [paymentType, setPaymentType] = useState<PaymentType>(() => getDefaultPaymentMethod() ?? 'cash');
  const [orderNotes, setOrderNotes] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [contactPhone, setContactPhone] = useState<string | null>(null);
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [gatewayAvailability, setGatewayAvailability] = useState<Record<string, boolean>>({});
  const [loadedShopId, setLoadedShopId] = useState<string | null>(null);

  const checkoutSectionRef = useRef<HTMLDivElement>(null);
  const placeOrderButtonRef = useRef<HTMLButtonElement>(null);

  const minOrder = Number(cart?.shop?.settings?.minOrderAmount ?? 0);
  const belowMin = cartTotal < minOrder && minOrder > 0;
  const shortfall = useMemo(() => Math.max(0, minOrder - cartTotal), [cartTotal, minOrder]);
  const resolvedAddressId = selectedAddress?.id ?? '';
  const checkoutError = placeOrder.error as { response?: { data?: { code?: string; error?: { code?: string } } } } | null;
  const errorCode = checkoutError?.response?.data?.error?.code ?? checkoutError?.response?.data?.code;
  const outOfArea = errorCode === 'OUT_OF_DELIVERY_AREA' || errorCode === 'OUTSIDE_SERVICE_AREA';

  const deliveryFeeSetting = Number(cart?.shop?.settings?.deliveryFee ?? 50);
  const freeDeliveryMin = Number(cart?.shop?.settings?.freeDeliveryMin ?? 0);
  const shouldChargeDelivery = (orderType === 'delivery' || orderType === 'online') && !(freeDeliveryMin > 0 && cartTotal >= freeDeliveryMin);
  const computedDeliveryFee = shouldChargeDelivery ? deliveryFeeSetting : 0;
  const taxRate = Number(cart?.shop?.settings?.taxRate ?? 0);
  const computedTax = Math.round(cartTotal * taxRate * 100) / 100;
  const computedPlatformFee = 0;
  const computedTotal = cartTotal + computedDeliveryFee + computedTax + computedPlatformFee;

  const { data: loyalty } = useLoyaltyBalance(cart?.shop?.id);
  const [usePoints, setUsePoints] = useState(false);

  const loyaltyRedeem = useMemo(() => {
    const cfg = loyalty?.config;
    if (!loyalty || !cfg?.enabled || cfg.pointValue <= 0) return null;
    if (loyalty.pointsBalance < cfg.threshold) return null;
    const maxByOrder = Math.floor(computedTotal / cfg.pointValue);
    const effectivePoints = Math.min(loyalty.pointsBalance, maxByOrder);
    if (effectivePoints < cfg.threshold) return null;
    const discount = Math.min(computedTotal, Math.round(effectivePoints * cfg.pointValue * 100) / 100);
    return { effectivePoints, discount, balance: loyalty.pointsBalance };
  }, [loyalty, computedTotal]);

  const appliedLoyaltyDiscount = usePoints && loyaltyRedeem ? loyaltyRedeem.discount : 0;
  const finalTotal = Math.max(0, Math.round((computedTotal - appliedLoyaltyDiscount) * 100) / 100);

  const availablePaymentTypes = useMemo(
    () => getAvailablePaymentTypes(cart?.shop?.settings?.enabledPaymentMethods, gatewayAvailability),
    [cart?.shop?.settings?.enabledPaymentMethods, gatewayAvailability],
  );

  const gwLoading = Boolean(cart?.shop?.id && loadedShopId !== cart.shop.id);

  useEffect(() => {
    const shopId = cart?.shop?.id;
    if (!shopId) return;
    let cancelled = false;
    apiClient.get(`/shops/${shopId}/gateway-availability`)
      .then((res: { data?: { data?: Array<{ provider: string; available: boolean }> } }) => {
        if (cancelled) return;
        const data = res?.data?.data ?? [];
        const availability: Record<string, boolean> = {};
        for (const item of data) {
          availability[item.provider] = item.available;
        }
        setGatewayAvailability(availability);
      })
      .catch(() => {
        if (!cancelled) setGatewayAvailability({});
      })
      .finally(() => {
        if (!cancelled) setLoadedShopId(shopId);
      });
    return () => { cancelled = true; };
  }, [cart?.shop?.id]);

  const resolvedPaymentType = useMemo<PaymentType>(() => {
    if (availablePaymentTypes.some((pt) => pt.key === paymentType)) {
      return paymentType;
    }
    if (!gwLoading && availablePaymentTypes.length > 0) {
      return availablePaymentTypes[0].key;
    }
    return paymentType;
  }, [availablePaymentTypes, gwLoading, paymentType]);

  const effectiveSelectedTable = orderType === 'dine_in' ? selectedTable : null;

  const needsMobile = resolvedPaymentType === 'jazzcash' || resolvedPaymentType === 'easypaisa';
  const buyerPhone = toLocalPakistaniMobile(contactPhone ?? user?.phone);
  const validBuyerPhone = isValidPakistaniMobile(buyerPhone);
  const validCustomerMobile = isValidPakistaniMobile(customerMobile);
  const checkoutDisabled =
    belowMin ||
    !cart?.shop?.isAcceptingOrders ||
    placeOrder.isPending ||
    !isOnline ||
    (orderType === 'delivery' && !resolvedAddressId) ||
    !validBuyerPhone ||
    (orderType === 'dine_in' && !effectiveSelectedTable) ||
    (needsMobile && !validCustomerMobile);

  const handleShowCheckout = useCallback(() => {
    setShowCheckout(true);
    setTimeout(() => checkoutSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }, []);

  const handleClearCart = useCallback(() => {
    clearCart();
  }, [clearCart]);

  const handlePlaceOrder = useCallback(() => {
    if (!cart || checkoutDisabled) return;
    setShowConfirmDialog(true);
  }, [cart, checkoutDisabled]);

  const handleConfirmOrder = useCallback(() => {
    if (!cart || checkoutDisabled) return;
    setShowConfirmDialog(false);
    placeOrder.mutate({
      orderType, paymentType: resolvedPaymentType,
      addressId: orderType === 'delivery' ? resolvedAddressId || undefined : undefined,
      tableNumber: orderType === 'dine_in' && effectiveSelectedTable ? effectiveSelectedTable : undefined,
      notes: orderNotes.trim() || undefined,
      customerMobile: customerMobile.trim() || undefined,
      checkoutPhone: validBuyerPhone ? buyerPhone : undefined,
      redeemPoints: usePoints && loyaltyRedeem ? loyaltyRedeem.effectivePoints : undefined,
    });
  }, [cart, checkoutDisabled, orderType, resolvedPaymentType, resolvedAddressId, orderNotes, customerMobile, buyerPhone, validBuyerPhone, placeOrder, usePoints, loyaltyRedeem, effectiveSelectedTable]);

  return (
    <div className="min-h-screen bg-background">
      <div className="hidden lg:block">
        <CustomerNavbar />
      </div>
      <MobilePageHeader
        title="My Cart"
        backHref="/"
        right={
          cartCount > 0 ? (
            <span className="rounded-full bg-[#FFEBE4] px-3 py-1 text-[12px] font-bold text-[#FF7622]">
              {cartCount} item{cartCount !== 1 ? 's' : ''}
            </span>
          ) : undefined
        }
      />

      <main className="mx-auto w-full max-w-3xl px-5 pb-36 pt-3 lg:pt-6">

        {/* Offline banner */}
        {!isOnline && (
          <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            You&apos;re offline — order cannot be placed until your connection is restored.
          </div>
        )}

        {/* Desktop Header */}
        <div className="hidden lg:flex mb-5 items-center gap-3">
          <Link
            href="/"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm transition hover:text-foreground"
            aria-label="Back to shops"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="font-display text-xl font-bold text-foreground">Your Cart</h1>
            {cartCount > 0 && (
              <p className="text-sm text-muted-foreground">
                {cartCount} item{cartCount !== 1 ? 's' : ''} · Rs. {cartTotal.toLocaleString()}
              </p>
            )}
          </div>
        </div>

        {cartLoading ? (
          <CartSkeleton />
        ) : !cart || cartCount === 0 ? (
          <EmptyState
            icon={<ShoppingBag size={48} />}
            title="Your cart is empty"
            description="Browse shops and add something delicious before checkout."
            action={
              <Link href="/" className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:bg-primary/90">
                Browse shops
              </Link>
            }
          />
        ) : (
          <>
            {/* Shop info */}
            <div className="mb-4 flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <Store className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground">{cart.shop?.profile?.shopName}</p>
                  <p className={cn('text-xs font-medium', cart.shop?.isAcceptingOrders ? 'text-green-600 dark:text-green-400' : 'text-destructive')}>
                    {cart.shop?.isAcceptingOrders ? 'Accepting orders' : 'Not accepting orders'}
                  </p>
                </div>
              </div>
              <button
                onClick={handleClearCart}
                className="flex items-center gap-1 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-1.5 text-xs font-semibold text-destructive transition hover:bg-destructive/20"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </button>
            </div>

            {/* Cart items */}
            <div className="mb-4 space-y-2.5">
              {cart.items.map((item) => (
                <CartItemRow key={item.id} item={item} onUpdateQty={updateItemQty} onRemove={removeItem} />
              ))}
            </div>

            {/* Estimated time */}
            {cart.shop?.settings?.avgPrepTimeMins && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
                <Clock className="h-4 w-4 text-primary/70" />
                <span className="text-sm font-medium text-muted-foreground">
                  {orderType === 'delivery' ? (
                    <>
                      Est. delivery in{' '}
                      <span className="font-semibold text-foreground">
                        {cart.shop.settings.avgPrepTimeMins + 20}–{cart.shop.settings.avgPrepTimeMins + 35} min
                      </span>
                      <span className="ml-1 text-xs text-muted-foreground/70">
                        ({cart.shop.settings.avgPrepTimeMins} min prep + ~20–35 min delivery)
                      </span>
                    </>
                  ) : orderType === 'takeaway' ? (
                    <>
                      Ready for pickup in{' '}
                      <span className="font-semibold text-foreground">
                        {cart.shop.settings.avgPrepTimeMins}–{cart.shop.settings.avgPrepTimeMins + 10} min
                      </span>
                    </>
                  ) : (
                    <>
                      Est. <span className="font-semibold text-foreground">{cart.shop.settings.avgPrepTimeMins} min</span> prep time
                    </>
                  )}
                </span>
              </div>
            )}

            {/* Order Summary */}
            <div className="mb-4 space-y-2 rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Subtotal ({cartCount} item{cartCount !== 1 ? 's' : ''})</span>
                <span className="text-sm font-semibold text-foreground">Rs. {cartTotal.toLocaleString()}</span>
              </div>
              {deliveryFeeSetting > 0 && (orderType === 'delivery' || orderType === 'online') && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    Delivery Fee
                    {freeDeliveryMin > 0 && cartTotal >= freeDeliveryMin ? (
                      <span className="ml-1.5 rounded bg-green-500/10 px-1.5 py-0.5 text-[10px] font-medium text-green-600 dark:text-green-400">FREE</span>
                    ) : freeDeliveryMin > 0 ? (
                      <span className="ml-1.5 text-[10px] text-muted-foreground/70">Free above Rs. {freeDeliveryMin.toLocaleString()}</span>
                    ) : null}
                  </span>
                  <span className="text-sm font-semibold text-foreground">
                    {computedDeliveryFee === 0
                      ? <span className="text-green-600 dark:text-green-400">Free</span>
                      : `Rs. ${computedDeliveryFee.toLocaleString()}`}
                  </span>
                </div>
              )}
              {taxRate > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Tax ({(taxRate * 100).toFixed(0)}%)</span>
                  <span className="text-sm font-semibold text-foreground">Rs. {computedTax.toLocaleString()}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Platform Fee</span>
                <span className="text-sm font-semibold text-foreground">Rs. {computedPlatformFee.toLocaleString()}</span>
              </div>

              {/* Loyalty points */}
              {loyaltyRedeem && (
                <>
                  <hr className="border-border" />
                  <button
                    type="button"
                    onClick={() => setUsePoints((v) => !v)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-xl border px-3 py-2.5 transition',
                      usePoints
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : 'border-border bg-muted/30 hover:bg-muted/50',
                    )}
                  >
                    <span className="flex items-center gap-2 text-left">
                      <span className={cn(
                        'flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold',
                        usePoints ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-border text-transparent',
                      )}>✓</span>
                      <span>
                        <span className="block text-sm font-semibold text-foreground">Use {loyaltyRedeem.effectivePoints.toLocaleString()} points</span>
                        <span className="block text-[11px] text-muted-foreground">You have {loyaltyRedeem.balance.toLocaleString()} points</span>
                      </span>
                    </span>
                    <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">− Rs. {loyaltyRedeem.discount.toLocaleString()}</span>
                  </button>
                </>
              )}
              {appliedLoyaltyDiscount > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-emerald-600 dark:text-emerald-400">Loyalty discount</span>
                  <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">− Rs. {appliedLoyaltyDiscount.toLocaleString()}</span>
                </div>
              )}

              <hr className="border-border" />
              <div className="flex items-center justify-between">
                <span className="text-base font-bold text-foreground">Total</span>
                <span className="text-lg font-bold text-primary">Rs. {finalTotal.toLocaleString()}</span>
              </div>
            </div>

            {/* Below-minimum warning */}
            {shortfall > 0 && (
              <div role="alert" className="mb-4 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                  Add Rs. {shortfall.toLocaleString()} more to reach the minimum order.
                </p>
              </div>
            )}

            {/* Checkout trigger */}
            {!showCheckout ? (
              <button
                onClick={handleShowCheckout}
                disabled={belowMin || !cart.shop?.isAcceptingOrders}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:bg-primary/90 disabled:opacity-50"
              >
                Proceed to Checkout <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <div ref={checkoutSectionRef} className="rounded-2xl border border-border bg-card p-5 shadow-sm">

                {/* Checkout header */}
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Complete Order</p>
                    <h2 className="text-base font-bold text-foreground">Confirm details</h2>
                  </div>
                  <button
                    onClick={() => setShowCheckout(false)}
                    className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted"
                    aria-label="Close checkout"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Step indicator */}
                <div className="mb-5 flex flex-wrap items-center gap-2" role="progressbar" aria-label="Checkout progress" aria-valuenow={2} aria-valuemin={1} aria-valuemax={3}>
                  {['Cart', 'Details and payment', 'Confirm'].map((step, idx) => (
                    <div key={step} className="flex flex-1 items-center gap-2">
                      <div className={cn(
                        'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold',
                        idx <= 1 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                      )}>
                        {idx === 0 ? '✓' : idx + 1}
                      </div>
                      <span className={cn('text-[10px] font-semibold uppercase tracking-wide', idx <= 1 ? 'text-primary' : 'text-muted-foreground')}>
                        {step}
                      </span>
                      {idx < 2 && <div className="h-px flex-1 bg-primary/30" />}
                    </div>
                  ))}
                </div>

                {/* Order Type */}
                <div className="mb-5">
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Order Type</label>
                  <div className="grid grid-cols-3 gap-2">
                    {ORDER_TYPES.map((type) => {
                      const Icon = type.icon;
                      const active = orderType === type.key;
                      return (
                        <button
                          key={type.key}
                          onClick={() => setOrderType(type.key)}
                          aria-pressed={active}
                          className={cn(
                            'flex flex-col items-center gap-1.5 rounded-xl border-2 p-3 text-center transition-all',
                            active ? 'border-primary bg-primary/10' : 'border-border bg-background hover:border-primary/40',
                          )}
                        >
                          <Icon className={cn('h-5 w-5', active ? 'text-primary' : 'text-muted-foreground')} />
                          <span className={cn('text-xs font-bold', active ? 'text-primary' : 'text-foreground')}>{type.label}</span>
                          <span className="text-[10px] leading-tight text-muted-foreground">{type.caption}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dine-in Table */}
                {orderType === 'dine_in' && (
                  <div className="mb-5">
                    <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Select a Table
                    </label>
                    <TablePicker
                      shopId={cart.shop?.id ?? ''}
                      value={selectedTable}
                      onChange={setSelectedTable}
                      onClear={() => setSelectedTable(null)}
                    />
                  </div>
                )}

                {/* Delivery Address */}
                {orderType === 'delivery' && (
                  <div className="mb-5" id="checkout-addresses">
                    <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Delivery Address</label>
                    {outOfArea && <p role="alert" className="mb-2 rounded-xl bg-orange-500/10 p-3 text-sm font-medium">
                      This restaurant is too far from that address. Choose another address below or <Link href="/profile#addresses" className="underline">change your saved address</Link>.
                    </p>}
                    {addresses && addresses.length > 0 ? (
                      <div className="space-y-2">
                        {addresses.map((address) => {
                          const active = resolvedAddressId === address.id;
                          return (
                            <button
                              key={address.id}
                              onClick={() => { selectAddress(address); placeOrder.reset(); }}
                              aria-pressed={active}
                              className={cn(
                                'w-full rounded-xl border-2 p-3.5 text-left transition-all',
                                active ? 'border-primary bg-primary/10' : 'border-border bg-background hover:border-primary/40',
                              )}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className={cn('text-sm font-bold', active ? 'text-primary' : 'text-foreground')}>
                                    {address.label}{' '}
                                    {address.isDefault && (
                                      <span className="ml-1 text-xs font-normal text-muted-foreground">Default</span>
                                    )}
                                  </p>
                                  <p className="mt-0.5 text-xs text-muted-foreground">{address.addressLine1}, {address.city}</p>
                                  {address.landmark && <p className="mt-1 text-xs text-muted-foreground">Landmark: {address.landmark}</p>}
                                  {address.isForSomeoneElse && <p className="mt-1 text-xs text-muted-foreground">For {address.recipientName} · {address.recipientPhone}</p>}
                                </div>
                                {active && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <Link
                        href="/profile#addresses"
                        className="flex items-center justify-between rounded-xl border border-dashed border-primary/30 bg-primary/5 p-4 transition hover:bg-primary/10"
                      >
                        <div>
                          <p className="text-sm font-semibold text-primary">No saved addresses</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">Add a delivery address to continue</p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-primary/60" />
                      </Link>
                    )}
                  </div>
                )}

                <label className="mb-4 grid gap-1 text-sm font-semibold">
                  Phone number <span className="font-normal text-muted-foreground">(required)</span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    maxLength={11}
                    pattern="03[0-9]{9}"
                    value={buyerPhone}
                    placeholder="03XXXXXXXXX"
                    aria-invalid={buyerPhone.length > 0 && !validBuyerPhone}
                    onChange={event => {
                      setContactPhone(normalizePakistaniMobileInput(event.target.value));
                      placeOrder.reset();
                    }}
                    className="min-h-11 rounded-xl border border-border bg-background px-3 font-normal"
                  />
                </label>
                {buyerPhone.length > 0 && !validBuyerPhone && (
                  <p role="alert" className="mb-3 -mt-2 text-xs font-medium text-destructive">
                    Enter an 11-digit mobile number in 03XXXXXXXXX format.
                  </p>
                )}
                {(errorCode === 'COD_DISABLED' || errorCode === 'COD_ALREADY_ACTIVE') && (
                  <p role="alert" className="mb-3 rounded-xl bg-orange-500/10 p-3 text-sm">
                    {errorCode === 'COD_DISABLED' ? 'Cash on delivery is unavailable for this number. Choose another payment method below.' : 'This number already has an active cash delivery. Check Orders or choose another payment method.'}
                  </p>
                )}
                {/* Payment Method */}
                <div className="mb-5">
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Payment Method</label>
                  <div className="space-y-2">
                    {availablePaymentTypes.map((pt) => {
                      const active = resolvedPaymentType === pt.key;
                      const brand = PAYMENT_BRAND[pt.key];
                      const Icon = brand?.icon ?? CreditCard;
                      return (
                        <button
                          key={pt.key}
                          onClick={() => setPaymentType(pt.key)}
                          aria-pressed={active}
                          className={cn(
                            'flex w-full items-center gap-3 rounded-xl border-2 p-3.5 text-left transition-all',
                            active ? `${brand?.activeBorder} ${brand?.activeBg}` : 'border-border bg-background hover:border-border/80',
                          )}
                        >
                          <div className={cn(
                            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                            active ? `${brand?.badgeBg} ${brand?.badgeText}` : 'bg-muted text-muted-foreground',
                          )}>
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="flex-1">
                            <p className={cn('text-sm font-bold', active ? brand?.activeText : 'text-foreground')}>{pt.label}</p>
                            <p className="text-xs text-muted-foreground">{pt.caption}</p>
                          </div>
                          {active && <CheckCircle2 className={cn('h-4 w-4 shrink-0', brand?.activeText)} />}
                        </button>
                      );
                    })}
                  </div>

                  {/* Mobile number for digital payments */}
                  {(resolvedPaymentType === 'jazzcash' || resolvedPaymentType === 'easypaisa') && (
                    <div className="mt-3">
                      <label htmlFor="customer-mobile" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <Smartphone className="h-3.5 w-3.5" /> Mobile Number <span className="text-destructive">*</span>
                      </label>
                      <input
                        id="customer-mobile"
                        type="tel"
                        inputMode="numeric"
                        maxLength={11}
                        pattern="03[0-9]{9}"
                        value={customerMobile}
                        onChange={(e) => setCustomerMobile(e.target.value.replace(/\D/g, '').slice(0, 11))}
                        placeholder="03XXXXXXXXX"
                        aria-invalid={customerMobile.length > 0 && !validCustomerMobile}
                        className="w-full rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/50 focus:border-primary focus:bg-card focus:ring-4 focus:ring-primary/10"
                      />
                      {customerMobile.length > 0 && !validCustomerMobile && (
                        <p role="alert" className="mt-1 text-[11px] font-medium text-destructive">
                          Enter an 11-digit mobile number in 03XXXXXXXXX format.
                        </p>
                      )}
                      <p className="mt-1 text-[11px] text-muted-foreground">Your JazzCash/EasyPaisa registered mobile number</p>
                    </div>
                  )}
                </div>

                {/* Special Instructions */}
                <div className="mb-5">
                  <label htmlFor="order-notes" className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <FileText className="h-3.5 w-3.5" /> Special Instructions{' '}
                    <span className="font-normal normal-case text-muted-foreground/60">(optional)</span>
                  </label>
                  <textarea
                    id="order-notes"
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="Allergy info, gate code, delivery notes…"
                    rows={3}
                    maxLength={400}
                    className="w-full resize-none rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/50 focus:border-primary focus:bg-card focus:ring-4 focus:ring-primary/10"
                  />
                </div>

                {/* Place Order */}
                <button
                  ref={placeOrderButtonRef}
                  onClick={handlePlaceOrder}
                  disabled={checkoutDisabled}
                  className="flex w-full h-[54px] items-center justify-center gap-2 rounded-[14px] bg-[#FF7622] text-[15px] font-bold uppercase tracking-wide text-white shadow-warm transition hover:bg-[#e86717] active:scale-[0.98] disabled:opacity-50"
                >
                  {placeOrder.isPending ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Placing order…
                    </>
                  ) : (
                    <>Place Order · Rs. {finalTotal.toLocaleString()} <ChevronRight className="h-4 w-4" /></>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </main>

      <div className="hidden lg:block">
        <CustomerFooter />
      </div>
      <MobileBottomNav />

      {/* ── Checkout Confirmation Dialog ──────────────────────────────────── */}
      <Dialog.Root open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm" />
          <Dialog.Content aria-describedby={undefined} onCloseAutoFocus={event => {
            if (!placeOrderButtonRef.current) return;
            event.preventDefault();
            placeOrderButtonRef.current.focus();
          }} className="fixed inset-x-4 top-1/2 z-[71] mx-auto max-w-sm -translate-y-1/2 rounded-2xl border border-border bg-card p-6 shadow-2xl">
            <Dialog.Title className="text-base font-bold text-foreground">Confirm Your Order</Dialog.Title>
            <div className="mt-3 space-y-2 rounded-xl bg-muted/50 p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{cartCount} item{cartCount !== 1 ? 's' : ''}</span>
                <span className="font-semibold text-foreground">Rs. {cartTotal.toLocaleString()}</span>
              </div>
              {computedDeliveryFee > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Delivery</span>
                  <span className="font-semibold text-foreground">Rs. {computedDeliveryFee.toLocaleString()}</span>
                </div>
              )}
              {appliedLoyaltyDiscount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>Loyalty discount</span>
                  <span className="font-semibold">− Rs. {appliedLoyaltyDiscount.toLocaleString()}</span>
                </div>
              )}
              <div className="border-t border-border pt-2 flex justify-between">
                <span className="font-bold text-foreground">Total</span>
                <span className="text-lg font-black text-foreground">Rs. {finalTotal.toLocaleString()}</span>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              <Package className="h-3.5 w-3.5 shrink-0" />
              <span>
                {orderType === 'delivery' ? 'Delivery' : orderType === 'takeaway' ? 'Takeaway' : 'Dine In'}
                {' · '}
                {PAYMENT_BRAND[resolvedPaymentType]?.label ?? resolvedPaymentType}
              </span>
            </div>
            {orderType === 'delivery' && selectedAddress && <p className="mt-2 text-xs text-muted-foreground">
              {selectedAddress.label} · {selectedAddress.addressLine1}
              {selectedAddress.landmark && ` · ${selectedAddress.landmark}`}
              {selectedAddress.isForSomeoneElse && ` · For ${selectedAddress.recipientName} (${selectedAddress.recipientPhone})`}
            </p>}
            <div className="mt-4 flex gap-3">
              <button
                onClick={() => setShowConfirmDialog(false)}
                className="flex-1 rounded-xl border border-border bg-muted/40 py-2.5 text-sm font-semibold text-foreground transition hover:bg-muted"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmOrder}
                className="flex-1 rounded-xl bg-primary py-2.5 text-sm font-bold text-white transition hover:bg-primary/90"
              >
                Place Order
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

export default function CartPage() {
  return (
    <RequireAuth gateIcon={ShoppingBag} gateHeading="Sign in to view your cart" gateBody="You need an account to save cart items and complete checkout.">
      <Suspense fallback={<p role="status" className="p-5">Loading your cart…</p>}><CartContent /></Suspense>
    </RequireAuth>
  );
}
