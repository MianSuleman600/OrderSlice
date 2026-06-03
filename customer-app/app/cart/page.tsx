'use client';

import { useCallback, useMemo, useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import {
  AlertCircle, ArrowLeft, CheckCircle2, ChevronRight, Clock, CreditCard, FileText,
  MapPin, Minus, Package, Plus, ShoppingBag, Smartphone, Store, Trash2, X, Wallet, Landmark,
} from 'lucide-react';
import { useCart } from '@/src/providers/CartContext';
import { useAddresses } from '@/features/profile/hooks/useAddresses';
import { usePlaceOrder } from '@/features/orders/hooks/useOrders';
import { useLoyaltyBalance } from '@/features/loyalty/hooks/useLoyalty';
import type { OrderType, PaymentType } from '@/features/orders/types';
import TablePicker from '@/features/tables/components/TablePicker';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';
import RequireAuth from '@/src/components/RequireAuth';
import EmptyState from '@/src/components/EmptyState';
import { cn, formatCurrency } from '@/lib/utils';
import apiClient from '@/lib/apiClient';

// ─── Constants ─────────────────────────────────────────────────────────────────

const ORDER_TYPES: { key: OrderType; label: string; caption: string; icon: typeof Package }[] = [
  { key: 'delivery', label: 'Delivery', caption: 'Delivered to your address', icon: MapPin },
  { key: 'takeaway', label: 'Takeaway', caption: 'Pick up from the shop', icon: Package },
  { key: 'dine_in', label: 'Dine In', caption: 'Eat at the restaurant', icon: Clock },
];

const PAYMENT_BRAND: Record<string, { label: string; caption: string; icon: typeof CreditCard; activeBg: string; activeBorder: string; activeText: string; badgeBg: string; badgeText: string }> = {
  cash: {
    label: 'Cash on Delivery',
    caption: 'Pay when you receive',
    icon: Wallet,
    activeBg: 'bg-amber-50',
    activeBorder: 'border-amber-500',
    activeText: 'text-amber-700',
    badgeBg: 'bg-amber-500',
    badgeText: 'text-white',
  },
  jazzcash: {
    label: 'JazzCash',
    caption: 'Pay with JazzCash wallet',
    icon: Landmark,
    activeBg: 'bg-red-50',
    activeBorder: 'border-red-500',
    activeText: 'text-red-700',
    badgeBg: 'bg-red-500',
    badgeText: 'text-white',
  },
  easypaisa: {
    label: 'EasyPaisa',
    caption: 'Pay with EasyPaisa account',
    icon: Landmark,
    activeBg: 'bg-green-50',
    activeBorder: 'border-green-500',
    activeText: 'text-green-700',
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
};

function CartItemRow({ item, onUpdateQty, onRemove, isUpdating }: {
  item: CartItemType; onUpdateQty: (id: string, qty: number) => void; onRemove: (id: string) => void; isUpdating?: boolean;
}) {
  // Optimistic items added while a server response is in flight have no
  // authoritative price/name yet (server prices everything). Render a
  // placeholder until the cart refetch fills in the real values.
  const isPending = item.unitPrice === '' || item.unitPrice == null;
  const lineTotal = Number(item.unitPrice) * item.quantity;

  return (
    <div className={cn('rounded-xl border border-neutral-100 bg-white p-4 transition-opacity', (isUpdating || isPending) && 'opacity-60')}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-neutral-900">{item.name || 'Adding…'}</p>
          {item.sizeName && (
            <p className="mt-0.5 text-xs font-medium uppercase tracking-wide text-neutral-400">{item.sizeName}</p>
          )}
          {item.notes && (
            <p className="mt-1 text-xs text-neutral-400 line-clamp-2">{item.notes}</p>
          )}
          <p className="mt-1 text-xs text-neutral-400">
            {isPending ? '—' : `Rs. ${Number(item.unitPrice).toLocaleString()} each`}
          </p>
        </div>
        <p className="shrink-0 text-sm font-bold text-neutral-900">
          {isPending ? '—' : `Rs. ${lineTotal.toLocaleString()}`}
        </p>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <div className="flex items-center gap-1 rounded-lg border border-neutral-100 bg-neutral-50 p-0.5">
          <button
            type="button"
            onClick={() => onRemove(item.id)}
            aria-label={item.quantity === 1 ? `Remove ${item.name}` : `Decrease quantity`}
            className="flex h-11 w-11 items-center justify-center rounded-md text-neutral-400 transition hover:bg-white hover:text-red-500"
          >
            {item.quantity === 1 ? <Trash2 className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
          </button>
          <span className="flex h-11 w-11 items-center justify-center text-sm font-bold text-neutral-800">{item.quantity}</span>
          <button
            type="button"
            onClick={() => onUpdateQty(item.id, item.quantity + 1)}
            disabled={item.quantity >= 20}
            aria-label={`Increase quantity of ${item.name}`}
            className="flex h-11 w-11 items-center justify-center rounded-md text-neutral-400 transition hover:bg-white hover:text-neutral-700 disabled:opacity-30"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

function CartSkeleton() {
  return (
    <div className="space-y-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-24 animate-pulse rounded-xl bg-neutral-100" />
      ))}
    </div>
  );
}

function CartContent() {
  const {
    cart, cartCount, cartTotal, updateItemQty, removeItem, clearCart, isLoading: cartLoading,
  } = useCart();
  const { data: addresses } = useAddresses();
  const placeOrder = usePlaceOrder();

  const [showCheckout, setShowCheckout] = useState(false);
  const [orderType, setOrderType] = useState<OrderType>('delivery');
  const [paymentType, setPaymentType] = useState<PaymentType>('cash');
  const [selectedAddress, setSelectedAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [gatewayAvailability, setGatewayAvailability] = useState<Record<string, boolean>>({});
  const [gwLoading, setGwLoading] = useState(true);

  const checkoutSectionRef = useRef<HTMLDivElement>(null);

  const minOrder = Number(cart?.shop?.settings?.minOrderAmount ?? 0);
  const belowMin = cartTotal < minOrder && minOrder > 0;
  const shortfall = useMemo(() => Math.max(0, minOrder - cartTotal), [cartTotal, minOrder]);
  const defaultAddress = addresses?.find((a) => a.isDefault);
  const resolvedAddressId = selectedAddress || defaultAddress?.id || '';

  const deliveryFeeSetting = Number(cart?.shop?.settings?.deliveryFee ?? 50);
  const freeDeliveryMin = Number(cart?.shop?.settings?.freeDeliveryMin ?? 0);
  const shouldChargeDelivery = (orderType === 'delivery' || orderType === 'online') && !(freeDeliveryMin > 0 && cartTotal >= freeDeliveryMin);
  const computedDeliveryFee = shouldChargeDelivery ? deliveryFeeSetting : 0;
  const taxRate = Number(cart?.shop?.settings?.taxRate ?? 0);
  const computedTax = Math.round(cartTotal * taxRate * 100) / 100;
  const computedPlatformFee = 0;
  const computedTotal = cartTotal + computedDeliveryFee + computedTax + computedPlatformFee;

  // ── Loyalty redemption ──────────────────────────────────────────────────────
  const { data: loyalty } = useLoyaltyBalance(cart?.shop?.id);
  const [usePoints, setUsePoints] = useState(false);

  // Mirror the backend cap: never redeem below the threshold, nor more than the
  // order can absorb. The server is authoritative and re-applies this on place.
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

  // Fetch gateway availability for the shop
  useEffect(() => {
    if (!cart?.shop?.id) return;
    let cancelled = false;
    setGwLoading(true);
    apiClient.get(`/shops/${cart.shop.id}/gateway-availability`)
      .then((res: any) => {
        if (cancelled) return;
        const data = res?.data?.data ?? res?.data ?? [];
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
        if (!cancelled) setGwLoading(false);
      });
    return () => { cancelled = true; };
  }, [cart?.shop?.id]);

  useEffect(() => {
    if (availablePaymentTypes.length > 0 && !availablePaymentTypes.some((pt) => pt.key === paymentType)) {
      setPaymentType(availablePaymentTypes[0].key);
    }
  }, [availablePaymentTypes, paymentType]);

  useEffect(() => {
    if (orderType !== 'dine_in') setSelectedTable(null);
  }, [orderType]);

  const needsMobile = paymentType === 'jazzcash' || paymentType === 'easypaisa';
  const checkoutDisabled = belowMin || !cart?.shop?.isAcceptingOrders || placeOrder.isPending || (orderType === 'delivery' && !resolvedAddressId) || (orderType === 'dine_in' && !selectedTable) || (needsMobile && !customerMobile.trim());

  // ── Handlers ────────────────────────────────────────────────────────────────

  const handleShowCheckout = useCallback(() => {
    setShowCheckout(true);
    setTimeout(() => checkoutSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }, []);

  const handleClearCart = useCallback(() => {
    clearCart();
  }, [clearCart]);

  const handlePlaceOrder = useCallback(() => {
    if (!cart || checkoutDisabled) return;
    placeOrder.mutate({
      orderType, paymentType,
      addressId: orderType === 'delivery' ? resolvedAddressId || undefined : undefined,
      tableNumber: orderType === 'dine_in' && selectedTable ? selectedTable : undefined,
      notes: orderNotes.trim() || undefined,
      customerMobile: customerMobile.trim() || undefined,
      redeemPoints: usePoints && loyaltyRedeem ? loyaltyRedeem.balance : undefined,
    });
  }, [cart, checkoutDisabled, orderType, paymentType, resolvedAddressId, orderNotes, customerMobile, placeOrder, usePoints, loyaltyRedeem]);

  return (
    <div className="min-h-screen bg-neutral-50">
      <CustomerNavbar />

      <main className="mx-auto w-full max-w-3xl px-4 pb-36 pt-4 sm:px-6">
        {/* Header */}
        <div className="mb-5 flex items-center gap-3">
          <Link href="/" className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-500 shadow-sm transition hover:text-neutral-800" aria-label="Back to shops">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-neutral-900">Your Cart</h1>
            {cartCount > 0 && (
              <p className="text-sm text-neutral-500">{cartCount} item{cartCount !== 1 ? 's' : ''} · Rs. {cartTotal.toLocaleString()}</p>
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
              <Link href="/" className="inline-flex items-center gap-2 rounded-full bg-orange-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-orange-500/20 transition hover:bg-orange-600">
                Browse shops
              </Link>
            }
          />
        ) : (
          <>
            {/* Shop info */}
            <div className="mb-4 flex items-center justify-between rounded-xl border border-neutral-100 bg-white px-4 py-3 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50">
                  <Store className="h-5 w-5 text-orange-500" />
                </div>
                <div>
                  <p className="text-sm font-bold text-neutral-900">{cart.shop?.profile?.shopName}</p>
                  <p className={cn('text-xs font-medium', cart.shop?.isAcceptingOrders ? 'text-green-600' : 'text-red-500')}>
                    {cart.shop?.isAcceptingOrders ? 'Accepting orders' : 'Not accepting orders'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={handleClearCart}
                  className="flex items-center gap-1 rounded-lg border border-red-100 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-500 transition hover:bg-red-100">
                  <Trash2 className="h-3.5 w-3.5" />Clear
                </button>
              </div>
            </div>

            {/* Cart items */}
            <div className="mb-4 space-y-2.5">
              {cart.items.map((item) => (
                <CartItemRow key={item.id} item={item} onUpdateQty={updateItemQty} onRemove={removeItem} />
              ))}
            </div>

            {/* Prep time */}
            {cart.shop?.settings?.avgPrepTimeMins && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-neutral-100 bg-white px-4 py-3 shadow-sm">
                <Clock className="h-4 w-4 text-orange-400" />
                <span className="text-sm font-medium text-neutral-600">
                  Est. {cart.shop.settings.avgPrepTimeMins} min prep time
                </span>
              </div>
            )}

            {/* Order Summary */}
            <div className="mb-4 space-y-2 rounded-xl border border-neutral-100 bg-white px-4 py-3 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-sm text-neutral-500">Subtotal ({cartCount} item{cartCount !== 1 ? 's' : ''})</span>
                <span className="text-sm font-semibold text-neutral-900">Rs. {cartTotal.toLocaleString()}</span>
              </div>
              {deliveryFeeSetting > 0 && (orderType === 'delivery' || orderType === 'online') && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-neutral-500">
                    Delivery Fee
                    {freeDeliveryMin > 0 && cartTotal >= freeDeliveryMin ? (
                      <span className="ml-1.5 rounded bg-green-50 px-1.5 py-0.5 text-[10px] font-medium text-green-600">FREE</span>
                    ) : freeDeliveryMin > 0 ? (
                      <span className="ml-1.5 text-[10px] text-neutral-400">Free above Rs. {freeDeliveryMin.toLocaleString()}</span>
                    ) : null}
                  </span>
                  <span className="text-sm font-semibold text-neutral-900">
                    {computedDeliveryFee === 0 ? <span className="text-green-600">Free</span> : `Rs. ${computedDeliveryFee.toLocaleString()}`}
                  </span>
                </div>
              )}
              {taxRate > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-neutral-500">Tax ({(taxRate * 100).toFixed(0)}%)</span>
                  <span className="text-sm font-semibold text-neutral-900">Rs. {computedTax.toLocaleString()}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-sm text-neutral-500">Platform Fee</span>
                <span className="text-sm font-semibold text-neutral-900">Rs. {computedPlatformFee.toLocaleString()}</span>
              </div>

              {/* Loyalty points redemption */}
              {loyaltyRedeem && (
                <>
                  <hr className="border-neutral-100" />
                  <button
                    type="button"
                    onClick={() => setUsePoints((v) => !v)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-xl border px-3 py-2.5 transition',
                      usePoints ? 'border-emerald-300 bg-emerald-50' : 'border-neutral-200 bg-neutral-50 hover:bg-neutral-100',
                    )}
                  >
                    <span className="flex items-center gap-2 text-left">
                      <span className={cn('flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold', usePoints ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-neutral-300 text-transparent')}>✓</span>
                      <span>
                        <span className="block text-sm font-semibold text-neutral-900">Use {loyaltyRedeem.effectivePoints.toLocaleString()} points</span>
                        <span className="block text-[11px] text-neutral-500">You have {loyaltyRedeem.balance.toLocaleString()} points</span>
                      </span>
                    </span>
                    <span className="text-sm font-bold text-emerald-600">− Rs. {loyaltyRedeem.discount.toLocaleString()}</span>
                  </button>
                </>
              )}
              {appliedLoyaltyDiscount > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-emerald-600">Loyalty discount</span>
                  <span className="text-sm font-semibold text-emerald-600">− Rs. {appliedLoyaltyDiscount.toLocaleString()}</span>
                </div>
              )}

              <hr className="border-neutral-100" />
              <div className="flex items-center justify-between">
                <span className="text-base font-bold text-neutral-900">Total</span>
                <span className="text-lg font-bold text-orange-500">Rs. {finalTotal.toLocaleString()}</span>
              </div>
            </div>

            {/* Below-minimum warning */}
            {shortfall > 0 && (
              <div role="alert" className="mb-4 flex items-start gap-3 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <p className="text-sm font-medium text-amber-700">Add Rs. {shortfall.toLocaleString()} more to reach the minimum order.</p>
              </div>
            )}

            {/* Checkout trigger */}
            {!showCheckout ? (
              <button onClick={handleShowCheckout} disabled={belowMin || !cart.shop?.isAcceptingOrders}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-orange-500 py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-500/20 transition hover:bg-orange-600 disabled:opacity-50">
                Proceed to Checkout <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <div ref={checkoutSectionRef} className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-neutral-400 uppercase tracking-wide">Complete Order</p>
                    <h2 className="text-base font-bold text-neutral-900">Confirm details</h2>
                  </div>
                  <button onClick={() => setShowCheckout(false)} className="flex h-11 w-11 items-center justify-center rounded-full text-neutral-400 transition hover:bg-neutral-100" aria-label="Close checkout">
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Step indicator */}
                <div className="mb-5 flex items-center gap-2" role="progressbar" aria-label="Checkout progress" aria-valuenow={3} aria-valuemin={1} aria-valuemax={4}>
                  {['Cart', 'Details', 'Payment', 'Confirm'].map((step, idx) => (
                    <div key={step} className="flex items-center gap-2 flex-1">
                      <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                        idx < 3 ? 'bg-orange-500 text-white' : 'bg-neutral-100 text-neutral-400'
                      }`}>
                        {idx < 3 ? '✓' : idx + 1}
                      </div>
                      <span className={`text-[10px] font-semibold uppercase tracking-wide ${
                        idx < 3 ? 'text-orange-600' : 'text-neutral-400'
                      }`}>
                        {step}
                      </span>
                      {idx < 3 && <div className="flex-1 h-px bg-orange-200" />}
                    </div>
                  ))}
                </div>

                {/* Order Type */}
                <div className="mb-5">
                  <label className="mb-2 block text-xs font-semibold text-neutral-500 uppercase tracking-wide">Order Type</label>
                  <div className="grid grid-cols-3 gap-2">
                    {ORDER_TYPES.map((type) => {
                      const Icon = type.icon;
                      const active = orderType === type.key;
                      return (
                        <button key={type.key} onClick={() => setOrderType(type.key)} aria-pressed={active}
                          className={cn(
                            'flex flex-col items-center gap-1.5 rounded-xl border-2 p-3 text-center transition-all',
                            active ? 'border-orange-500 bg-orange-50' : 'border-neutral-100 bg-white hover:border-orange-200',
                          )}>
                          <Icon className={cn('h-5 w-5', active ? 'text-orange-500' : 'text-neutral-400')} />
                          <span className={cn('text-xs font-bold', active ? 'text-orange-700' : 'text-neutral-700')}>{type.label}</span>
                          <span className="text-[10px] leading-tight text-neutral-400">{type.caption}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dine-in Table Selection */}
                {orderType === 'dine_in' && (
                  <div className="mb-5">
                    <label className="mb-2 block text-xs font-semibold text-neutral-500 uppercase tracking-wide">
                      🍽️ Select a Table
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
                  <div className="mb-5">
                    <label className="mb-2 block text-xs font-semibold text-neutral-500 uppercase tracking-wide">Delivery Address</label>
                    {addresses && addresses.length > 0 ? (
                      <div className="space-y-2">
                        {addresses.map((address) => {
                          const active = resolvedAddressId === address.id;
                          return (
                            <button key={address.id} onClick={() => setSelectedAddress(address.id)} aria-pressed={active}
                              className={cn(
                                'w-full rounded-xl border-2 p-3.5 text-left transition-all',
                                active ? 'border-orange-500 bg-orange-50' : 'border-neutral-100 bg-white hover:border-orange-200',
                              )}>
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className={cn('text-sm font-bold', active ? 'text-orange-700' : 'text-neutral-800')}>
                                    {address.label} {address.isDefault && <span className="ml-1 text-xs font-normal text-neutral-400">Default</span>}
                                  </p>
                                  <p className="mt-0.5 text-xs text-neutral-500">{address.addressLine1}, {address.city}</p>
                                </div>
                                {active && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <Link href="/profile"
                        className="flex items-center justify-between rounded-xl border border-dashed border-orange-200 bg-orange-50 p-4 transition hover:bg-orange-100">
                        <div>
                          <p className="text-sm font-semibold text-orange-700">No saved addresses</p>
                          <p className="mt-0.5 text-xs text-orange-500">Add a delivery address to continue</p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-orange-400" />
                      </Link>
                    )}
                  </div>
                )}

                {/* Payment */}
                <div className="mb-5">
                  <label className="mb-2 block text-xs font-semibold text-neutral-500 uppercase tracking-wide">Payment Method</label>
                  <div className="space-y-2">
                    {availablePaymentTypes.map((pt) => {
                      const active = paymentType === pt.key;
                      const brand = PAYMENT_BRAND[pt.key];
                      const Icon = brand?.icon ?? CreditCard;
                      return (
                        <button key={pt.key} onClick={() => setPaymentType(pt.key)} aria-pressed={active}
                          className={cn(
                            'flex w-full items-center gap-3 rounded-xl border-2 p-3.5 text-left transition-all',
                            active ? `${brand?.activeBorder} ${brand?.activeBg}` : 'border-neutral-100 bg-white hover:border-neutral-300',
                          )}>
                          <div className={cn(
                            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                            active ? `${brand?.badgeBg} ${brand?.badgeText}` : 'bg-neutral-100 text-neutral-400',
                          )}>
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="flex-1">
                            <p className={cn('text-sm font-bold', active ? brand?.activeText : 'text-neutral-800')}>{pt.label}</p>
                            <p className="text-xs text-neutral-400">{pt.caption}</p>
                          </div>
                          {active && (
                            <CheckCircle2 className={cn('h-4 w-4 shrink-0', brand?.activeText)} />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Mobile number input for digital payments */}
                  {(paymentType === 'jazzcash' || paymentType === 'easypaisa') && (
                    <div className="mt-3">
                      <label htmlFor="customer-mobile" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-neutral-500 uppercase tracking-wide">
                        <Smartphone className="h-3.5 w-3.5" /> Mobile Number <span className="text-red-400">*</span>
                      </label>
                      <input
                        id="customer-mobile"
                        type="tel"
                        inputMode="numeric"
                        value={customerMobile}
                        onChange={(e) => setCustomerMobile(e.target.value.replace(/\D/g, '').slice(0, 12))}
                        placeholder="03XX-XXXXXXX"
                        className="w-full rounded-xl border border-neutral-100 bg-neutral-50 px-4 py-3 text-sm text-neutral-800 outline-none transition placeholder:text-neutral-300 focus:border-orange-300 focus:bg-white focus:ring-4 focus:ring-orange-500/10"
                      />
                      <p className="mt-1 text-[11px] text-neutral-400">Your JazzCash/EasyPaisa registered mobile number</p>
                    </div>
                  )}
                </div>

                {/* Notes */}
                <div className="mb-5">
                  <label htmlFor="order-notes" className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-neutral-500 uppercase tracking-wide">
                    <FileText className="h-3.5 w-3.5" /> Special Instructions <span className="font-normal normal-case text-neutral-300">(optional)</span>
                  </label>
                  <textarea id="order-notes" value={orderNotes} onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="Allergy info, gate code, delivery notes…" rows={3} maxLength={400}
                    className="w-full resize-none rounded-xl border border-neutral-100 bg-neutral-50 px-4 py-3 text-sm text-neutral-800 outline-none transition placeholder:text-neutral-300 focus:border-orange-300 focus:bg-white focus:ring-4 focus:ring-orange-500/10" />
                </div>

                {/* Place order button */}
                <button onClick={handlePlaceOrder} disabled={checkoutDisabled}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-orange-500 py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-500/20 transition hover:bg-orange-600 disabled:opacity-50">
                  {placeOrder.isPending ? (
                    <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Placing order…</>
                  ) : (
                    <>Place Order · Rs. {finalTotal.toLocaleString()} <ChevronRight className="h-4 w-4" /></>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </main>

      <MobileBottomNav />
    </div>
  );
}

export default function CartPage() {
  return (
    <RequireAuth gateIcon={ShoppingBag} gateHeading="Sign in to view your cart" gateBody="You need an account to save cart items and complete checkout.">
      <CartContent />
    </RequireAuth>
  );
}
