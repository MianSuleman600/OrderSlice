'use client';

import { AppImage } from '@/src/components/media/AppImage';

import { use, useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft, Phone, ShoppingBag, MapPin, CheckCircle2, Circle, XCircle,
  Package, Truck, CookingPot, ThumbsUp, Clock, CreditCard, AlertCircle, ChevronRight,
  FileText, Share2, Mail, Wallet, Landmark, ExternalLink, Smartphone,
} from 'lucide-react';
import { cn, formatCurrency } from '@/lib/utils';
import toast from 'react-hot-toast';
import { useOrderById, usePaymentStatus, useInitiatePayment, useConfirmPayment } from '@/features/orders/hooks/useOrders';
import { useQueryClient } from '@tanstack/react-query';
import { ORDER_STATUS_STEPS, ORDER_STATUS_LABELS, isPastOrder } from '@/features/orders/types';
import { ReorderPanel } from '@/features/orders/components/ReorderPanel';
import type { OrderStatus } from '@/features/orders/types';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import CustomerFooter from '@/src/layouts/CustomerFooter';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';
import MobilePageHeader from '@/src/components/MobilePageHeader';
import RequireAuth from '@/src/components/RequireAuth';
import OrderReviewCard from '@/features/feedback/components/OrderReviewCard';
import ConfirmDeliveryCard from '@/features/orders/components/ConfirmDeliveryCard';
import OrderCommentSection from '@/features/orders/components/OrderCommentSection';
import { connectSocket } from '@/lib/socketClient';

const stepIcons: Record<string, typeof CheckCircle2> = {
  new: Clock, accepted: ThumbsUp, preparing: CookingPot, ready: Package, dispatched: Truck, delivered: CheckCircle2,
};

const STATUS_COLORS: Record<string, string> = {
  new: 'text-blue-600 bg-blue-50 border-blue-200 dark:text-blue-300 dark:bg-blue-950/40 dark:border-blue-900',
  accepted: 'text-sky-600 bg-sky-50 border-sky-200 dark:text-sky-300 dark:bg-sky-950/40 dark:border-sky-900',
  preparing: 'text-amber-600 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-950/40 dark:border-amber-900',
  ready: 'text-emerald-600 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-900',
  dispatched: 'text-violet-600 bg-violet-50 border-violet-200 dark:text-violet-300 dark:bg-violet-950/40 dark:border-violet-900',
  delivered: 'text-green-600 bg-green-50 border-green-200 dark:text-green-300 dark:bg-green-950/40 dark:border-green-900',
  cancelled: 'text-red-600 bg-red-50 border-red-200 dark:text-red-300 dark:bg-red-950/40 dark:border-red-900',
  rejected: 'text-red-600 bg-red-50 border-red-200 dark:text-red-300 dark:bg-red-950/40 dark:border-red-900',
};

const PAYMENT_LABELS: Record<string, string> = {
  cash: 'Cash on Delivery',
  jazzcash: 'JazzCash',
  easypaisa: 'EasyPaisa',
};

const PAYMENT_DESCRIPTIONS: Record<string, string> = {
  cash: 'Pay with cash when your order is delivered',
  jazzcash: 'Pay using your JazzCash mobile wallet',
  easypaisa: 'Pay using your EasyPaisa account',
};

const PAYMENT_ICONS: Record<string, typeof CreditCard> = {
  cash: Wallet,
  jazzcash: Landmark,
  easypaisa: Landmark,
};

const PAYMENT_BRAND_COLORS: Record<string, { bg: string; border: string; iconBg: string; iconText: string }> = {
  cash:      { bg: 'bg-amber-50 dark:bg-amber-950/30',  border: 'border-amber-100 dark:border-amber-900', iconBg: 'bg-amber-100 dark:bg-amber-900/40', iconText: 'text-amber-600 dark:text-amber-400' },
  jazzcash:  { bg: 'bg-red-50 dark:bg-red-950/30',      border: 'border-red-100 dark:border-red-900',     iconBg: 'bg-red-100 dark:bg-red-900/40',     iconText: 'text-red-600 dark:text-red-400' },
  easypaisa: { bg: 'bg-green-50 dark:bg-green-950/30',  border: 'border-green-100 dark:border-green-900', iconBg: 'bg-green-100 dark:bg-green-900/40', iconText: 'text-green-600 dark:text-green-400' },
};

function formatDateTime(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-PK', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function OrderContent({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { data: order, isLoading, isError } = useOrderById(orderId);
  const [liveStatus, setLiveStatus] = useState<'live' | 'reconnecting'>('reconnecting');

  useEffect(() => {
    // Auth is via the HttpOnly customer_access_token cookie, which is sent in the
    // socket handshake because the client uses withCredentials. The backend
    // auto-joins this customer to their `customer:<id>` room on connect, so no
    // explicit join is needed — we just listen for order:status for this order.
    const socket = connectSocket();

    const handleStatus = (data: { orderId?: string }) => {
      if (data.orderId === orderId) {
        queryClient.invalidateQueries({ queryKey: ['customer-order', orderId] });
      }
    };
    const handleConnect = () => setLiveStatus('live');
    const handleDisconnect = () => setLiveStatus('reconnecting');

    socket.on('order:status', handleStatus);
    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.io.on('reconnect_attempt', handleDisconnect);
    setLiveStatus(socket.connected ? 'live' : 'reconnecting');

    return () => {
      socket.off('order:status', handleStatus);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.io.off('reconnect_attempt', handleDisconnect);
    };
  }, [orderId, queryClient]);

  const isCancelled = order?.status === 'cancelled' || order?.status === 'rejected';
  const currentStepIndex = ORDER_STATUS_STEPS.indexOf(order?.status as OrderStatus);
  const isGatewayPayment = order?.paymentType === 'jazzcash' || order?.paymentType === 'easypaisa';

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="hidden lg:block">
        <CustomerNavbar />
      </div>
      <MobilePageHeader
        title={isLoading ? 'Tracking Order' : (order?.shop?.profile?.shopName ?? 'Track Order')}
        backHref="/orders"
      />
      <RequireAuth
        gateIcon={ShoppingBag}
        gateHeading="Sign in to view your order"
        gateBody="You need an account to track and manage your orders."
      >
        <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-32 pt-3 lg:pt-6">
        {/* Desktop Back + title */}
        <div className="hidden lg:flex mb-4 items-center gap-3">
          <button onClick={() => router.back()} aria-label="Go back" className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm transition hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="font-display text-lg font-bold text-foreground">
              {isLoading ? '...' : (order?.shop?.profile?.shopName ?? 'Order Details')}
            </h1>
            {order && (
              <p className="text-sm text-muted-foreground">{formatDateTime(order.createdAt)}</p>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <div className="h-32 animate-pulse rounded-2xl bg-muted/60" />
            <div className="h-48 animate-pulse rounded-2xl bg-muted/60" />
            <div className="h-24 animate-pulse rounded-2xl bg-muted/60" />
          </div>
        ) : isError || !order ? (
          <div className="mt-12 flex flex-col items-center text-center">
            <XCircle className="mb-4 h-12 w-12 text-muted-foreground/40" />
            <h2 className="text-xl font-bold text-foreground">Order not found</h2>
            <Link href="/orders" className="mt-3 text-sm font-semibold text-primary hover:underline">
              Back to orders
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Order Status Card */}
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                    <ShoppingBag className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-muted-foreground">#{order.id.slice(-8).toUpperCase()}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className={cn('inline-block rounded-full border px-3 py-0.5 text-xs font-semibold', STATUS_COLORS[order.status])}>
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                      {!isCancelled && order.status !== 'delivered' && (
                        <span className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                          liveStatus === 'live' ? 'bg-green-50 text-green-600 dark:bg-green-950/40 dark:text-green-400' : 'bg-muted text-muted-foreground',
                        )}>
                          <span className={cn(
                            'h-1.5 w-1.5 rounded-full',
                            liveStatus === 'live' ? 'animate-pulse bg-green-500' : 'bg-muted-foreground/40',
                          )} />
                          {liveStatus === 'live' ? 'Live' : 'Reconnecting…'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Total</p>
                  <p className="text-lg font-bold text-primary">{formatCurrency(order.totalAmount)}</p>
                </div>
              </div>

              {order.shop?.profile?.supportPhone && (
                <a
                  href={`tel:${order.shop.profile.supportPhone}`}
                  className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-border bg-muted/50 py-2.5 text-sm font-semibold text-foreground transition hover:border-primary/40 hover:text-primary"
                >
                  <Phone className="h-4 w-4" />
                  Call {order.shop.profile.shopName}
                </a>
              )}
            </div>

            {/* Order Type + Payment method */}
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <div className="flex items-center gap-4 text-sm">
                <div className="flex-1">
                  <p className="text-xs font-medium text-muted-foreground">Order Type</p>
                  <p className="mt-1 font-semibold text-foreground capitalize">{order.orderType.replace('_', ' · ')}</p>
                </div>
                <div className="h-8 w-px bg-border" />
                <div className="flex-1">
                  <p className="text-xs font-medium text-muted-foreground">Payment</p>
                  <p className="mt-1 font-semibold text-foreground">{PAYMENT_LABELS[order.paymentType ?? ''] ?? order.paymentType ?? 'Not set'}</p>
                </div>
              </div>
            </div>

            {/* Payment Status & Callback Handling */}
            {isGatewayPayment && (
              <PaymentCallbackHandler
                orderId={orderId}
                paymentType={order.paymentType!}
                totalAmount={order.totalAmount}
                searchParams={searchParams}
              />
            )}

            {order.paymentType === 'cash' && (
              <div className={cn('rounded-2xl border p-5 shadow-sm', PAYMENT_BRAND_COLORS.cash.border, PAYMENT_BRAND_COLORS.cash.bg)}>
                <div className="flex items-center gap-3">
                  <div className={cn('flex h-10 w-10 items-center justify-center rounded-xl', PAYMENT_BRAND_COLORS.cash.iconBg, PAYMENT_BRAND_COLORS.cash.iconText)}>
                    <Wallet className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground">Cash on Delivery</p>
                    <p className={cn('text-xs', PAYMENT_BRAND_COLORS.cash.iconText)}>Pay {formatCurrency(order.totalAmount)} when you receive your order</p>
                  </div>
                </div>
              </div>
            )}

            {/* Timeline */}
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h3 className="mb-5 text-sm font-semibold text-muted-foreground">
                {isCancelled ? ORDER_STATUS_LABELS[order.status] : 'Order Progress'}
              </h3>

              {isCancelled ? (
                <div className="flex items-center gap-4 rounded-xl border border-red-100 bg-red-50 px-4 py-4 dark:border-red-900 dark:bg-red-950/30">
                  <XCircle className="h-8 w-8 shrink-0 text-red-500" />
                  <div>
                    <p className="font-semibold text-red-700 dark:text-red-300">{order.status === 'rejected' ? 'The restaurant declined this order.' : 'This order has been cancelled.'}</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-0">
                  {ORDER_STATUS_STEPS.map((step, idx) => {
                    const isCompleted = idx <= currentStepIndex;
                    const isCurrent = idx === currentStepIndex;
                    const Icon = stepIcons[step] || Circle;

                    return (
                      <div key={step} className="flex items-start gap-3">
                        <div className="flex flex-col items-center">
                          <div className={cn(
                            'flex h-9 w-9 items-center justify-center rounded-full transition-all',
                            isCurrent ? 'bg-primary text-primary-foreground ring-4 ring-primary/15' :
                            isCompleted ? 'bg-primary/15 text-primary' :
                            'bg-muted text-muted-foreground/50'
                          )}>
                            <Icon className="h-4 w-4" />
                          </div>
                          {idx < ORDER_STATUS_STEPS.length - 1 && (
                            <div className={cn('h-8 w-0.5 rounded-full', isCompleted ? 'bg-primary/30' : 'bg-border')} />
                          )}
                        </div>
                        <div className={cn('pb-8', idx === ORDER_STATUS_STEPS.length - 1 && 'pb-0')}>
                          <p className={cn(
                            'text-sm font-semibold',
                            isCurrent ? 'text-primary' : isCompleted ? 'text-foreground' : 'text-muted-foreground'
                          )}>
                            {ORDER_STATUS_LABELS[step]}
                          </p>
                          {isCurrent && (
                            <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-primary">
                              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                              Current status
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <ConfirmDeliveryCard orderId={orderId} status={order.status} />

            <OrderReviewCard orderId={orderId} shopId={order.shopId} status={order.status} />

            <OrderCommentSection orderId={orderId} shopName={order.shop?.profile?.shopName} />

            {(order.deliveryAddressText || order.address || order.notes) && (
              <div className="grid gap-4 sm:grid-cols-2">
                {(order.deliveryAddressText || order.address) && (
                  <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                    <div className="mb-2 flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-primary" />
                      <h3 className="text-sm font-semibold text-muted-foreground">Delivery Address</h3>
                    </div>
                    <p className="font-semibold text-foreground">{order.deliveryAddressText ?? `${order.address?.addressLine1}, ${order.address?.city}`}</p>
                    {order.deliveryLandmark && <p className="mt-1 text-sm text-muted-foreground">Landmark: {order.deliveryLandmark}</p>}
                    {order.recipientName && <p className="mt-1 text-sm text-muted-foreground">For {order.recipientName} · {order.recipientPhone}</p>}
                  </div>
                )}
                {order.notes && (
                  <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                    <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Notes</h3>
                    <p className="text-sm text-foreground">{order.notes}</p>
                  </div>
                )}
              </div>
            )}

            {/* Items */}
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <div className="mb-3 flex items-center gap-2">
                <h3 className="text-sm font-semibold text-muted-foreground">Items ({order.items.length})</h3>
              </div>
              <div className="space-y-2.5">
                {order.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between rounded-xl border border-border bg-muted/50 px-4 py-3">
                    {item.image?.src && (
                      <div className="mr-3 w-12 shrink-0 overflow-hidden rounded-lg">
                        <AppImage image={item.image} alt="" sizes="48px" aspectRatio="1/1" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-foreground">{item.name}</p>
                      {item.sizeName && (
                        <p className="mt-0.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">{item.sizeName}</p>
                      )}
                    </div>
                    <div className="ml-4 flex items-center gap-4">
                      <p className="text-xs text-muted-foreground">x{item.quantity}</p>
                      <p className="text-sm font-bold text-foreground">{formatCurrency(item.subtotal)}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
                <p className="text-sm font-semibold text-foreground">Total</p>
                <p className="text-lg font-bold text-primary">{formatCurrency(order.totalAmount)}</p>
              </div>
            </div>

            {isPastOrder(order.status) && <ReorderPanel order={order} />}
            {order.status === 'delivered' && (
              <ReceiptCard order={order} />
            )}
          </div>
        )}
        </main>
      </RequireAuth>
      <div className="hidden lg:block">
        <CustomerFooter />
      </div>
      <MobileBottomNav />
    </div>
  );
}

function PaymentCallbackHandler({ orderId, paymentType, totalAmount, searchParams }: {
  orderId: string;
  paymentType: string;
  totalAmount: string;
  searchParams: URLSearchParams;
}) {
  const { data: paymentStatus, isLoading: paymentStatusLoading, refetch: refetchPayment } = usePaymentStatus(orderId);
  const initiatePayment = useInitiatePayment();
  const confirmPayment = useConfirmPayment();

  const [mobileNumber, setMobileNumber] = useState('');
  const [validationError, setValidationError] = useState('');

  const txnRef = searchParams.get('txnRef');
  const returnStatus = searchParams.get('status');

  useEffect(() => {
    if (txnRef && !returnStatus) {
      // Legacy flow: gateway returned directly to frontend with a txnRef to confirm.
      // Only used when there is no ?status param (i.e. the backend return handler has
      // NOT already processed this payment). When both txnRef and status are present,
      // the new hosted-checkout flow already settled the payment on the backend — skip
      // the confirmPayment call to avoid a TX_ALREADY_FAILED error.
      const gatewayData: Record<string, string> = {};
      searchParams.forEach((value, key) => { gatewayData[key] = value; });
      confirmPayment.mutate({ transactionId: txnRef, providerData: gatewayData }, {
        onSuccess: () => {
          refetchPayment();
        },
      });
    } else if (returnStatus) {
      // Hosted-checkout return: the backend already verified & settled the
      // payment, then redirected here with ?status. Just refresh and inform.
      refetchPayment();
      if (returnStatus === 'success') toast.success('Payment successful!');
      else if (returnStatus === 'failed') toast.error('Payment failed or was cancelled.');
      else if (returnStatus === 'pending') toast('Payment is being confirmed — we\'ll update this shortly.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [txnRef, returnStatus]);

  const status = paymentStatus?.status;
  const isPending = status === 'pending' || status === 'no_payment' || !status;
  const isFailed = status === 'failed';
  const isSuccessful = status === 'succeeded' || status === 'completed' || status === 'confirmed';

  const providerLabel = PAYMENT_LABELS[paymentType] ?? paymentType;
  const Icon = PAYMENT_ICONS[paymentType] ?? CreditCard;

  const showMobileInput = (paymentType === 'jazzcash' || paymentType === 'easypaisa') && (isPending || isFailed);

  const handlePay = async () => {
    if (showMobileInput) {
      const sanitized = mobileNumber.replace(/\D/g, '');
      const isValid = (sanitized.startsWith('03') && sanitized.length === 11) || 
                      (sanitized.startsWith('3') && sanitized.length === 10);
      
      if (!isValid) {
        setValidationError('Please enter a valid 11-digit mobile number (e.g. 03XXXXXXXXX)');
        return;
      }
      setValidationError('');
    }

    initiatePayment.mutate({
      orderId,
      provider: paymentType,
      returnUrl: `${window.location.origin}/order-success?orderId=${orderId}`,
      customerMobile: mobileNumber || undefined,
    }, {
      onSuccess: (result) => {
        refetchPayment();
        // When a hosted-checkout redirect/form-POST is returned, the browser
        // navigates to the gateway (handled by the hook) — don't flash a toast.
        if (!result?.redirectUrl && !result?.formPost) {
          toast.success("Payment request sent successfully!");
        }
      }
    });
  };

  if (paymentStatusLoading || confirmPayment.isPending) {
    return (
      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 animate-pulse rounded-xl bg-muted" />
          <div className="space-y-2">
            <div className="h-4 w-28 animate-pulse rounded bg-muted" />
            <div className="h-3 w-20 animate-pulse rounded bg-muted/60" />
          </div>
        </div>
      </div>
    );
  }

  const brandColor = PAYMENT_BRAND_COLORS[paymentType] ?? PAYMENT_BRAND_COLORS.cash;

  return (
    <div className={cn(
      'relative overflow-hidden rounded-2xl border p-5 shadow-sm transition-all duration-300',
      isSuccessful ? 'border-green-100 bg-green-50 dark:border-green-900 dark:bg-green-950/30' :
      isFailed ? 'border-red-100 bg-red-50 dark:border-red-900 dark:bg-red-950/30' :
      `${brandColor.border} ${brandColor.bg}`
    )}>
      {/* Dynamic Synchronous Processing MPIN Waiting State overlay */}
      {initiatePayment.isPending && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-card/95 p-6 text-center backdrop-blur-sm animate-in fade-in zoom-in duration-300">
          <div className="relative mb-4 flex items-center justify-center">
            {/* Outer spinning ring */}
            <div className="h-14 w-14 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            {/* Inner pulsing smartphone icon */}
            <Smartphone className="absolute h-5 w-5 text-primary animate-pulse" />
          </div>
          <h4 className="text-base font-bold text-foreground">Waiting for MPIN Confirmation...</h4>
          <p className="mt-1 max-w-xs text-xs text-muted-foreground leading-relaxed">
            A secure payment request has been sent to <span className="font-bold text-foreground">{mobileNumber || "your mobile number"}</span>. Please unlock your phone to complete the transaction of {formatCurrency(totalAmount)}.
          </p>
          <div className="mt-4 rounded-lg bg-primary/10 px-3 py-1.5 text-[11px] font-medium text-primary animate-pulse">
            Keep your phone nearby. Do not close or refresh this page.
          </div>
        </div>
      )}

      {/* Main Payment Section */}
      <div className="flex items-center gap-3 mb-3">
        <div className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-300',
          isSuccessful ? 'bg-green-100 text-green-600' :
          isFailed ? 'bg-red-100 text-red-600' :
          brandColor.iconBg
        )}>
          {isSuccessful ? <CheckCircle2 className="h-5 w-5 animate-bounce" /> :
           isFailed ? <XCircle className="h-5 w-5" /> :
           <Icon className={cn('h-5 w-5', brandColor.iconText)} />}
        </div>
        <div className="flex-1">
          <p className="text-sm font-bold text-foreground">{providerLabel}</p>
          <p className="text-xs text-muted-foreground">{PAYMENT_DESCRIPTIONS[paymentType] ?? ''}</p>
        </div>
      </div>

      {/* Mobile Wallet Form & Instructions */}
      {showMobileInput && (
        <div className="my-4 border-t border-border/60 pt-4">
          <label htmlFor="wallet-mobile" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            <Smartphone className="h-3.5 w-3.5 text-muted-foreground" />
            {paymentType === 'easypaisa' ? 'EasyPaisa Account Number' : 'JazzCash Wallet Number'}
          </label>
          <div className="relative rounded-xl shadow-sm">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <span className="text-sm text-muted-foreground font-medium">🇵🇰 +92</span>
            </div>
            <input
              id="wallet-mobile"
              type="tel"
              inputMode="numeric"
              value={mobileNumber}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, '').slice(0, 11);
                setMobileNumber(val);
                if (validationError) setValidationError('');
              }}
              placeholder="3XXXXXXXXX"
              className={cn(
                "w-full rounded-xl border bg-background py-3 pl-16 pr-4 text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground/40",
                validationError ? "border-red-300 focus:border-red-400 focus:ring-red-500/10 dark:border-red-800" : "border-border focus:border-primary/50 focus:ring-4 focus:ring-primary/10"
              )}
            />
          </div>
          {validationError && (
            <p className="mt-1 text-xs text-red-500 font-medium">{validationError}</p>
          )}

          {/* Dynamic payment instructions based on provider */}
          <div className="mt-4 rounded-xl bg-muted/40 border border-border p-3.5 space-y-2.5">
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Payment Instructions</p>
            {paymentType === 'easypaisa' ? (
              <>
                <div className="flex gap-2">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">1</div>
                  <div className="text-xs text-muted-foreground leading-relaxed">
                    <span className="font-semibold text-foreground">Step 1:</span> Enter your EasyPaisa registered mobile number above.
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">2</div>
                  <div className="text-xs text-muted-foreground leading-relaxed">
                    <span className="font-semibold text-foreground">Step 2:</span> You will receive a payment confirmation prompt on your phone — approve it with your EasyPaisa PIN.
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">3</div>
                  <div className="text-xs text-muted-foreground leading-relaxed">
                    Ensure your EasyPaisa account is active and has sufficient balance.
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex gap-2">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">1</div>
                  <div className="text-xs text-muted-foreground leading-relaxed">
                    <span className="font-semibold text-foreground">For Jazz & Warid Networks:</span> Unlock your phone and you will receive a secure MPIN Input Prompt automatically.
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">2</div>
                  <div className="text-xs text-muted-foreground leading-relaxed">
                    <span className="font-semibold text-foreground">For Other Networks:</span> Log-in to your <span className="font-semibold">JazzCash App</span>, check pending approvals, and input your MPIN.
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">3</div>
                  <div className="text-xs text-muted-foreground leading-relaxed">
                    Ensure your JazzCash wallet account is active, unlocked, and has sufficient balance.
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Card Footer (Amount and Button) */}
      <div className="flex items-center justify-between mt-2 pt-2 border-t border-border/40">
        <div>
          <p className="text-lg font-bold text-foreground">{formatCurrency(totalAmount)}</p>
          <p className="text-xs mt-0.5">
            {isSuccessful && <span className="text-green-600 dark:text-green-400 font-semibold flex items-center gap-1">Paid successfully</span>}
            {isPending && !initiatePayment.isPending && <span className="text-amber-600 dark:text-amber-400 font-medium">Awaiting payment</span>}
            {isFailed && <span className="text-red-600 dark:text-red-400 font-semibold">Payment failed</span>}
          </p>
          {paymentStatus?.transaction?.transactionId && isSuccessful && (
            <p className="mt-0.5 text-xs text-muted-foreground font-mono">Ref: {paymentStatus.transaction.transactionId.slice(-12)}</p>
          )}
        </div>

        {(isPending || isFailed) && !txnRef && (
          <button
            onClick={handlePay}
            disabled={initiatePayment.isPending}
            className={cn(
              'shrink-0 rounded-full px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:opacity-50',
              isFailed ? 'bg-red-600 hover:bg-red-700 shadow-red-100 dark:shadow-none' : 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-primary/20'
            )}
          >
            {initiatePayment.isPending ? 'Processing…' : isFailed ? 'Pay Again' : 'Pay Now'}
          </button>
        )}
      </div>
    </div>
  );
}

function ReceiptCard({ order }: { order: any }) {
  const shopName = order?.shop?.profile?.shopName ?? 'Shop';
  const orderItems = order?.items ?? [];
  const orderId = order?.id ?? '';
  const totalAmount = Number(order?.totalAmount ?? 0);

  const generateWhatsAppMessage = () => {
    const items = orderItems.map((item: any) =>
      `${item.name} x${item.quantity} = PKR ${Number(item.unitPrice) * item.quantity}`
    ).join('\n');
    return `🧾 *Order Receipt - ${shopName}*\n\nOrder #: ${orderId.slice(-8).toUpperCase()}\nStatus: ${order.status}\n\n${items}\n\nTotal: PKR ${totalAmount}\n\nThank you for your order!`;
  };

  const whatsappUrl = () => {
    const phone = order?.shop?.profile?.supportPhone;
    if (!phone) return null;
    const formattedPhone = phone.replace(/^0/, '92');
    return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(generateWhatsAppMessage())}`;
  };

  const mailtoUrl = () => {
    const items = orderItems.map((item: any) =>
      `${item.name} x${item.quantity} = PKR ${Number(item.unitPrice) * item.quantity}`
    ).join('%0A');
    const subject = encodeURIComponent(`Order Receipt - ${shopName}`);
    const body = encodeURIComponent(
      `Order Receipt - ${shopName}%0A%0AOrder #: ${orderId.slice(-8).toUpperCase()}%0AStatus: ${order.status}%0A%0A${items}%0A%0ATotal: PKR ${totalAmount}%0A%0AThank you for your order!`
    );
    return `mailto:?subject=${subject}&body=${body}`;
  };

  return (
    <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-5 shadow-sm dark:border-emerald-900 dark:bg-emerald-950/30">
      <div className="flex items-center gap-3 mb-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400">
          <FileText className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-emerald-900 dark:text-emerald-200">Digital Receipt</h3>
          <p className="text-xs text-emerald-600 dark:text-emerald-400">Share your order receipt</p>
        </div>
      </div>

      <div className="space-y-2">
        {whatsappUrl() && (
          <a
            href={whatsappUrl()!}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            <Share2 className="h-4 w-4" />
            Share on WhatsApp
          </a>
        )}
        <a
          href={mailtoUrl()}
          className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-card px-4 py-2.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
        >
          <Mail className="h-4 w-4" />
          Share via Email
        </a>
      </div>
    </div>
  );
}

export default function OrderDetailPage({ params }: { params: Promise<{ orderId: string }> }) {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background flex flex-col items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
      </div>
    }>
      <OrderContent params={params} />
    </Suspense>
  );
}
