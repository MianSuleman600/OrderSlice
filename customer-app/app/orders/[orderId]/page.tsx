'use client';

import { use, useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft, Phone, ShoppingBag, MapPin, CheckCircle2, Circle, XCircle,
  Package, Truck, CookingPot, ThumbsUp, Clock, CreditCard, AlertCircle, ChevronRight,
  FileText, Share2, Mail, Wallet, Landmark, ExternalLink, Smartphone,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import toast from 'react-hot-toast';
import { useOrderById, usePaymentStatus, useInitiatePayment, useConfirmPayment } from '@/features/orders/hooks/useOrders';
import { useQueryClient } from '@tanstack/react-query';
import { ORDER_STATUS_STEPS, ORDER_STATUS_LABELS } from '@/features/orders/types';
import type { OrderStatus } from '@/features/orders/types';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';
import RequireAuth from '@/src/components/RequireAuth';
import OrderReviewCard from '@/features/feedback/components/OrderReviewCard';
import { getSocket, connectSocket } from '@/lib/socketClient';

const stepIcons: Record<string, typeof CheckCircle2> = {
  new: Clock, accepted: ThumbsUp, preparing: CookingPot, ready: Package, dispatched: Truck, delivered: CheckCircle2,
};

const STATUS_COLORS: Record<string, string> = {
  new: 'text-blue-600 bg-blue-50 border-blue-200',
  accepted: 'text-sky-600 bg-sky-50 border-sky-200',
  preparing: 'text-amber-600 bg-amber-50 border-amber-200',
  ready: 'text-emerald-600 bg-emerald-50 border-emerald-200',
  dispatched: 'text-violet-600 bg-violet-50 border-violet-200',
  delivered: 'text-green-600 bg-green-50 border-green-200',
  cancelled: 'text-red-600 bg-red-50 border-red-200',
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
  cash:      { bg: 'bg-amber-50',      border: 'border-amber-100',      iconBg: 'bg-amber-100',      iconText: 'text-amber-600' },
  jazzcash:  { bg: 'bg-red-50',        border: 'border-red-100',        iconBg: 'bg-red-100',        iconText: 'text-red-600' },
  easypaisa: { bg: 'bg-green-50',      border: 'border-green-100',      iconBg: 'bg-green-100',      iconText: 'text-green-600' },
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

  useEffect(() => {
    const socket = connectSocket();
    socket.on('order:status', (data) => {
      if (data.orderId === orderId) {
        queryClient.invalidateQueries({ queryKey: ['customer-order', orderId] });
      }
    });
    return () => { socket.off('order:status'); };
  }, [orderId, queryClient]);

  const isCancelled = order?.status === 'cancelled';
  const currentStepIndex = ORDER_STATUS_STEPS.indexOf(order?.status as OrderStatus);
  const isGatewayPayment = order?.paymentType === 'jazzcash' || order?.paymentType === 'easypaisa';

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col">
      <CustomerNavbar />
      <RequireAuth
        gateIcon={ShoppingBag}
        gateHeading="Sign in to view your order"
        gateBody="You need an account to track and manage your orders."
      >
        <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-32 pt-4 sm:px-6">
        {/* Back + title */}
        <div className="mb-4 flex items-center gap-3">
          <button onClick={() => router.back()} className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-500 shadow-sm transition hover:text-neutral-800">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-neutral-900">
              {isLoading ? '...' : (order?.shop?.profile?.shopName ?? 'Order Details')}
            </h1>
            {order && (
              <p className="text-sm text-neutral-500">{formatDateTime(order.createdAt)}</p>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <div className="h-32 animate-pulse rounded-2xl bg-neutral-100" />
            <div className="h-48 animate-pulse rounded-2xl bg-neutral-100" />
            <div className="h-24 animate-pulse rounded-2xl bg-neutral-100" />
          </div>
        ) : isError || !order ? (
          <div className="mt-12 flex flex-col items-center text-center">
            <XCircle className="mb-4 h-12 w-12 text-neutral-300" />
            <h2 className="text-xl font-bold text-neutral-900">Order not found</h2>
            <Link href="/orders" className="mt-3 text-sm font-semibold text-orange-600 hover:underline">
              Back to orders
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Order Status Card */}
            <div className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50">
                    <ShoppingBag className="h-6 w-6 text-orange-500" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-neutral-500">#{order.id.slice(-8).toUpperCase()}</p>
                    <span className={cn('mt-1 inline-block rounded-full border px-3 py-0.5 text-xs font-semibold', STATUS_COLORS[order.status])}>
                      {ORDER_STATUS_LABELS[order.status]}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-neutral-500">Total</p>
                  <p className="text-lg font-bold text-orange-600">Rs. {Number(order.totalAmount).toLocaleString()}</p>
                </div>
              </div>

              {order.shop?.profile?.supportPhone && (
                <a
                  href={`tel:${order.shop.profile.supportPhone}`}
                  className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 py-2.5 text-sm font-semibold text-neutral-700 transition hover:border-orange-200 hover:text-orange-600"
                >
                  <Phone className="h-4 w-4" />
                  Call {order.shop.profile.shopName}
                </a>
              )}
            </div>

            {/* Order Type + Payment method */}
            <div className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-4 text-sm">
                <div className="flex-1">
                  <p className="text-xs font-medium text-neutral-500">Order Type</p>
                  <p className="mt-1 font-semibold text-neutral-900 capitalize">{order.orderType.replace('_', ' · ')}</p>
                </div>
                <div className="h-8 w-px bg-neutral-100" />
                <div className="flex-1">
                  <p className="text-xs font-medium text-neutral-500">Payment</p>
                  <p className="mt-1 font-semibold text-neutral-900">{PAYMENT_LABELS[order.paymentType ?? ''] ?? order.paymentType ?? 'Not set'}</p>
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
                    <p className="text-sm font-bold text-neutral-900">Cash on Delivery</p>
                    <p className={cn('text-xs', PAYMENT_BRAND_COLORS.cash.iconText)}>Pay Rs. {Number(order.totalAmount).toLocaleString()} when you receive your order</p>
                  </div>
                </div>
              </div>
            )}

            {/* Timeline */}
            <div className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm">
              <h3 className="mb-5 text-sm font-semibold text-neutral-500">
                {isCancelled ? 'Order Cancelled' : 'Order Progress'}
              </h3>

              {isCancelled ? (
                <div className="flex items-center gap-4 rounded-xl border border-red-100 bg-red-50 px-4 py-4">
                  <XCircle className="h-8 w-8 shrink-0 text-red-500" />
                  <div>
                    <p className="font-semibold text-red-700">Order Cancelled</p>
                    <p className="text-sm text-red-500">This order has been cancelled.</p>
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
                            isCurrent ? 'bg-orange-500 text-white ring-4 ring-orange-100' :
                            isCompleted ? 'bg-orange-100 text-orange-600' :
                            'bg-neutral-100 text-neutral-300'
                          )}>
                            <Icon className="h-4 w-4" />
                          </div>
                          {idx < ORDER_STATUS_STEPS.length - 1 && (
                            <div className={cn('h-8 w-0.5 rounded-full', isCompleted ? 'bg-orange-200' : 'bg-neutral-100')} />
                          )}
                        </div>
                        <div className={cn('pb-8', idx === ORDER_STATUS_STEPS.length - 1 && 'pb-0')}>
                          <p className={cn(
                            'text-sm font-semibold',
                            isCurrent ? 'text-orange-700' : isCompleted ? 'text-neutral-900' : 'text-neutral-400'
                          )}>
                            {ORDER_STATUS_LABELS[step]}
                          </p>
                          {isCurrent && (
                            <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-orange-500">
                              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-orange-500" />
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

            <OrderReviewCard orderId={orderId} shopId={order.shopId} status={order.status} />

            {(order.address || order.notes) && (
              <div className="grid gap-4 sm:grid-cols-2">
                {order.address && (
                  <div className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm">
                    <div className="mb-2 flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-orange-500" />
                      <h3 className="text-sm font-semibold text-neutral-500">Delivery Address</h3>
                    </div>
                    <p className="font-semibold text-neutral-900">{order.address.label}</p>
                    <p className="mt-1 text-sm text-neutral-500">{order.address.addressLine1}, {order.address.city}</p>
                  </div>
                )}
                {order.notes && (
                  <div className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm">
                    <h3 className="mb-2 text-sm font-semibold text-neutral-500">Notes</h3>
                    <p className="text-sm text-neutral-700">{order.notes}</p>
                  </div>
                )}
              </div>
            )}

            {/* Items */}
            <div className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center gap-2">
                <h3 className="text-sm font-semibold text-neutral-500">Items ({order.items.length})</h3>
              </div>
              <div className="space-y-2.5">
                {order.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between rounded-xl border border-neutral-50 bg-neutral-50 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-neutral-900">{item.name}</p>
                      {item.sizeName && (
                        <p className="mt-0.5 text-xs font-medium text-neutral-400 uppercase tracking-wide">{item.sizeName}</p>
                      )}
                    </div>
                    <div className="ml-4 flex items-center gap-4">
                      <p className="text-xs text-neutral-500">x{item.quantity}</p>
                      <p className="text-sm font-bold text-neutral-900">Rs. {Number(item.subtotal).toLocaleString()}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-4">
                <p className="text-sm font-semibold text-neutral-700">Total</p>
                <p className="text-lg font-bold text-orange-600">Rs. {Number(order.totalAmount).toLocaleString()}</p>
              </div>
            </div>

            {order.status === 'delivered' && (
              <ReceiptCard order={order} />
            )}
          </div>
        )}
        </main>
      </RequireAuth>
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

  useEffect(() => {
    if (txnRef) {
      const gatewayData: Record<string, string> = {};
      searchParams.forEach((value, key) => { gatewayData[key] = value; });
      confirmPayment.mutate({ transactionId: txnRef, providerData: gatewayData }, {
        onSuccess: () => {
          refetchPayment();
        },
      });
    }
  }, [txnRef]);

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
      returnUrl: `${window.location.origin}/orders/${orderId}`,
      customerMobile: mobileNumber || undefined,
    }, {
      onSuccess: (result) => {
        refetchPayment();
        if (!result?.redirectUrl) {
          toast.success("Payment request sent successfully!");
        }
      }
    });
  };

  if (paymentStatusLoading || confirmPayment.isPending) {
    return (
      <div className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 animate-pulse rounded-xl bg-neutral-100" />
          <div className="space-y-2">
            <div className="h-4 w-28 animate-pulse rounded bg-neutral-100" />
            <div className="h-3 w-20 animate-pulse rounded bg-neutral-50" />
          </div>
        </div>
      </div>
    );
  }

  const brandColor = PAYMENT_BRAND_COLORS[paymentType] ?? { bg: 'bg-amber-50', border: 'border-amber-100', iconBg: 'bg-amber-100', iconText: 'text-amber-600' };

  return (
    <div className={cn(
      'relative overflow-hidden rounded-2xl border p-5 shadow-sm transition-all duration-300',
      isSuccessful ? 'border-green-100 bg-green-50' :
      isFailed ? 'border-red-100 bg-red-50' :
      `${brandColor.border} ${brandColor.bg}`
    )}>
      {/* Dynamic Synchronous Processing MPIN Waiting State overlay */}
      {initiatePayment.isPending && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-white/95 p-6 text-center backdrop-blur-sm animate-in fade-in zoom-in duration-300">
          <div className="relative mb-4 flex items-center justify-center">
            {/* Outer spinning ring */}
            <div className="h-14 w-14 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
            {/* Inner pulsing smartphone icon */}
            <Smartphone className="absolute h-5 w-5 text-orange-500 animate-pulse" />
          </div>
          <h4 className="text-base font-bold text-neutral-900">Waiting for MPIN Confirmation...</h4>
          <p className="mt-1 max-w-xs text-xs text-neutral-500 leading-relaxed">
            A secure payment request has been sent to <span className="font-bold text-neutral-800">{mobileNumber || "your mobile number"}</span>. Please unlock your phone to complete the transaction of Rs. {Number(totalAmount).toLocaleString()}.
          </p>
          <div className="mt-4 rounded-lg bg-orange-50 px-3 py-1.5 text-[11px] font-medium text-orange-700 animate-pulse">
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
          <p className="text-sm font-bold text-neutral-900">{providerLabel}</p>
          <p className="text-xs text-neutral-500">{PAYMENT_DESCRIPTIONS[paymentType] ?? ''}</p>
        </div>
      </div>

      {/* Mobile Wallet Form & Instructions */}
      {showMobileInput && (
        <div className="my-4 border-t border-neutral-100/60 pt-4">
          <label htmlFor="wallet-mobile" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-neutral-500 uppercase tracking-wide">
            <Smartphone className="h-3.5 w-3.5 text-neutral-400" /> JazzCash Wallet Number
          </label>
          <div className="relative rounded-xl shadow-sm">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <span className="text-sm text-neutral-400 font-medium">🇵🇰 +92</span>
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
                "w-full rounded-xl border bg-neutral-50 py-3 pl-16 pr-4 text-sm text-neutral-800 outline-none transition-all placeholder:text-neutral-300",
                validationError ? "border-red-300 focus:border-red-400 focus:ring-red-500/10" : "border-neutral-100 focus:border-orange-300 focus:bg-white focus:ring-4 focus:ring-orange-500/10"
              )}
            />
          </div>
          {validationError && (
            <p className="mt-1 text-xs text-red-500 font-medium">{validationError}</p>
          )}

          {/* Daraz-style dynamic elegant steps */}
          <div className="mt-4 rounded-xl bg-neutral-50/50 border border-neutral-100 p-3.5 space-y-2.5">
            <p className="text-[11px] font-bold text-neutral-600 uppercase tracking-wider">Payment Instructions</p>
            <div className="flex gap-2">
              <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-100 text-[10px] font-bold text-orange-600">1</div>
              <div className="text-xs text-neutral-600 leading-relaxed">
                <span className="font-semibold text-neutral-800">For Jazz & Warid Networks:</span> Unlock your phone and you will receive a secure MPIN Input Prompt automatically.
              </div>
            </div>
            <div className="flex gap-2">
              <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-100 text-[10px] font-bold text-orange-600">2</div>
              <div className="text-xs text-neutral-600 leading-relaxed">
                <span className="font-semibold text-neutral-800">For Other Networks:</span> Log-in to your <span className="font-semibold">JazzCash App</span>, check pending approvals, and input your MPIN.
              </div>
            </div>
            <div className="flex gap-2">
              <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-100 text-[10px] font-bold text-orange-600">3</div>
              <div className="text-xs text-neutral-500 leading-relaxed">
                Ensure your JazzCash wallet account is active, unlocked, and has sufficient balance.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Card Footer (Amount and Button) */}
      <div className="flex items-center justify-between mt-2 pt-2 border-t border-neutral-100/40">
        <div>
          <p className="text-lg font-bold text-neutral-900">Rs. {Number(totalAmount).toLocaleString()}</p>
          <p className="text-xs mt-0.5">
            {isSuccessful && <span className="text-green-600 font-semibold flex items-center gap-1">Paid successfully</span>}
            {isPending && !initiatePayment.isPending && <span className="text-amber-600 font-medium">Awaiting payment</span>}
            {isFailed && <span className="text-red-600 font-semibold">Payment failed</span>}
          </p>
          {paymentStatus?.transaction?.transactionId && isSuccessful && (
            <p className="mt-0.5 text-xs text-neutral-500 font-mono">Ref: {paymentStatus.transaction.transactionId.slice(-12)}</p>
          )}
        </div>

        {(isPending || isFailed) && !txnRef && (
          <button
            onClick={handlePay}
            disabled={initiatePayment.isPending}
            className={cn(
              'shrink-0 rounded-full px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:opacity-50',
              isFailed ? 'bg-red-600 hover:bg-red-700 shadow-red-100' : 'bg-orange-500 hover:bg-orange-600 shadow-orange-100'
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
    <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-5 shadow-sm">
      <div className="flex items-center gap-3 mb-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
          <FileText className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-emerald-900">Digital Receipt</h3>
          <p className="text-xs text-emerald-600">Share your order receipt</p>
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
          className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50"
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
      <div className="min-h-screen bg-neutral-50 flex flex-col items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-300 border-t-orange-500" />
      </div>
    }>
      <OrderContent params={params} />
    </Suspense>
  );
}