'use client';

import { useMemo, useState, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import {
  Radio,
  Save,
  RotateCcw,
  PauseCircle,
  PlayCircle,
  Clock3,
  MapPin,
  CreditCard,
  Globe,
  Settings,
  Gift,
  ShoppingCart,
  Timer,
  Check,
  Percent,
} from 'lucide-react';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { PlanFeatureGate } from '@/components/PlanFeatureGate';
import { useShopProfile } from '@/src/features/shop/hooks/useShopProfile';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { useSettingsDraft } from '@/src/features/settings/hooks/useSettingsDraft';
import { ButtonLoadingContent } from '@/components/ui/loading';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const formatPausedAt = (value: string | null | undefined) => {
  if (!value) return 'Not paused recently';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not paused recently';
  return new Intl.DateTimeFormat('en-PK', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
};

const PAYMENT_METHODS = ['cash', 'jazzcash', 'easypaisa'] as const;

// ─── Component ───────────────────────────────────────────────────────────────

export default function ShopSettingsPage() {
  const { shop } = useShop();
  const {
    profile,
    isLoading,
    isSaving,
    isUpdatingOrderIntake,
    isSavingTaxDelivery,
    saveProfile,
    updateOrderIntake,
    saveTaxDelivery,
  } = useShopProfile(shop?.id);

  const { model, update, reset, isDirty } = useSettingsDraft(profile);

  const [pauseDialogOpen, setPauseDialogOpen] = useState(false);

  // ── FIX: derive optimistic intake directly from profile so it never
  //    desyncs; a local override is only active while the user has the
  //    dialog open or a mutation is in-flight.
  const [optimisticOverride, setOptimisticOverride] = useState<boolean | null>(null);

  // ── FIX: ref to distinguish "user confirmed pause" from "user cancelled"
  //    inside onOpenChange, which fires synchronously before the mutation
  //    has a chance to flip isUpdatingOrderIntake to true.
  const pauseConfirmedRef = useRef(false);

  // Keep override in sync once the server responds (or on first load)
  useEffect(() => {
    if (!isUpdatingOrderIntake) {
      setOptimisticOverride(null); // let the profile value drive the UI
    }
  }, [isUpdatingOrderIntake, profile?.isAcceptingOrders]);

  // The effective intake value shown in the UI
  const isAccepting = optimisticOverride ?? profile?.isAcceptingOrders ?? true;

  const orderIntakeBadge = useMemo(
    () =>
      isAccepting
        ? {
          label: 'Accepting orders',
          className: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
        }
        : {
          label: 'Orders paused',
          className: 'bg-amber-500/10 text-amber-700 border-amber-500/20',
        },
    [isAccepting],
  );

  // ── Loyalty economics (derived, memoised) ───────────────────────────────────
  const loyaltyEconomics = useMemo(() => {
    const spendNeeded = model.pointsRedemptionThreshold / model.pointsPerRupee;
    const edr = (model.pointsRedemptionValue / spendNeeded) * 100;
    return {
      pointsFromSample: Math.floor(1600 * model.pointsPerRupee),
      spendNeeded: Math.ceil(spendNeeded),
      edr: edr.toFixed(2),
      edrHealthy: edr >= 1.5 && edr <= 3.5,
    };
  }, [model.pointsPerRupee, model.pointsRedemptionThreshold, model.pointsRedemptionValue]);

  if (!shop) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
        <p className="font-bold">Shop configuration not found.</p>
      </div>
    );
  }

  // ── Toggle handler ──────────────────────────────────────────────────────────
  const handleOrderIntakeChange = async (checked: boolean) => {
    if (!profile || isUpdatingOrderIntake) return;

    if (!checked) {
      // Optimistically show paused state and open confirmation dialog.
      // Do NOT call the API yet — wait for the user to confirm.
      setOptimisticOverride(false);
      pauseConfirmedRef.current = false;
      setPauseDialogOpen(true);
      return;
    }

    // Resuming orders — no confirmation needed, call API immediately.
    setOptimisticOverride(true);
    try {
      await updateOrderIntake(true);
      toast.success('Online orders are live again');
    } catch (error) {
      setOptimisticOverride(null); // revert to server value
      toast.error(
        error instanceof Error ? error.message : 'Failed to resume online orders',
      );
    }
  };

  // ── Confirm pause ───────────────────────────────────────────────────────────
  const confirmPauseOrders = async (e?: React.MouseEvent) => {
    e?.preventDefault();
    // Mark as confirmed SYNCHRONOUSLY before Radix closes the dialog and fires
    // onOpenChange(false). This prevents the cancel-path revert logic from
    // running and snapping the toggle back to ON.
    pauseConfirmedRef.current = true;

    try {
      await updateOrderIntake(false);
      setPauseDialogOpen(false);
      toast.success('Orders paused until you reopen');
    } catch (error) {
      // API failed — revert the optimistic override
      setOptimisticOverride(null);
      toast.error(
        error instanceof Error ? error.message : 'Failed to pause online orders',
      );
    } finally {
      pauseConfirmedRef.current = false;
    }
  };

  // ── Dialog open-change ─────────────────────────────────────────────────────
  const handlePauseDialogOpenChange = (open: boolean) => {
    if (!open) {
      setPauseDialogOpen(false);
      // Only revert the optimistic toggle if the user genuinely cancelled
      // (not if they clicked "Pause orders" which sets pauseConfirmedRef).
      if (!pauseConfirmedRef.current) {
        setOptimisticOverride(null); // snap back to the real server value
      }
    } else {
      setPauseDialogOpen(true);
    }
  };

  // ── Save handler ────────────────────────────────────────────────────────────
  const handleApply = async () => {
    if (model.enabledPaymentMethods.length === 0) {
      toast.error('Please select at least one payment method');
      return;
    }
    try {
      await Promise.all([
        saveProfile({
          openingTime: model.openingTime,
          closingTime: model.closingTime,
          autoAcceptOrders: model.autoAcceptOrders,
          showInstructionChips: model.showInstructionChips,
          timezone: model.timezone,
          latitude: model.latitude,
          longitude: model.longitude,
          serviceRadiusKm: model.serviceRadiusKm,
          enabledPaymentMethods: model.enabledPaymentMethods,
          autoAcceptThresholdPerHour: model.autoAcceptThresholdPerHour,
          maxConcurrentOrders: model.maxConcurrentOrders,
          orderRejectionTimeoutMinutes: model.orderRejectionTimeoutMinutes,
          enableLoyaltyProgram: model.enableLoyaltyProgram,
          pointsPerRupee: model.pointsPerRupee,
          pointsRedemptionThreshold: model.pointsRedemptionThreshold,
          pointsRedemptionValue: model.pointsRedemptionValue,
          loyaltyMinOrderValue: model.loyaltyMinOrderValue,
          minOrderAmount: model.minOrderAmount,
          avgPrepTimeMins: model.avgPrepTimeMins,
        }),
        saveTaxDelivery({
          taxRate: model.taxRate,
          deliveryFee: model.deliveryFee,
          freeDeliveryMin: model.freeDeliveryMin,
        }),
      ]);
      reset();
      toast.success('Shop settings updated');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to save settings',
      );
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <>
      <div className="space-y-4 sm:space-y-6 pb-24 sm:pb-20">

        {/* ── Page header ─────────────────────────────────────────────────── */}
        <header className="flex flex-col gap-3 sm:gap-4 px-1 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-xs font-black uppercase tracking-wider text-primary">
                Operations
              </p>
              <Badge className={orderIntakeBadge.className}>
                {orderIntakeBadge.label}
              </Badge>
              {isDirty && (
                <Badge
                  variant="outline"
                  className="bg-amber-500/10 text-amber-700 border-amber-500/20 text-xs font-black uppercase tracking-wider"
                >
                  Unsaved
                </Badge>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold sm:font-black tracking-tight text-foreground">
              Store Settings
            </h1>
            <p className="text-sm font-medium text-muted-foreground max-w-lg">
              Configure order handling, delivery zones, payments and loyalty.
            </p>
          </div>
        </header>

        <div className="space-y-4 sm:space-y-6">

          {/* ── 1. Order Intake ──────────────────────────────────────────── */}
          <section className="rounded-xl sm:rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4 shadow-sm">
            <div className="flex items-center gap-3 border-b border-border pb-3">
              <div className="rounded-lg bg-primary/10 p-2 text-primary">
                {isAccepting ? (
                  <PlayCircle className="h-4 w-4" />
                ) : (
                  <PauseCircle className="h-4 w-4" />
                )}
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-foreground">Online Order Intake</h2>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Accept or pause new online orders
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-muted/20 p-3 sm:p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full transition-colors ${isAccepting ? 'bg-emerald-500' : 'bg-gray-400'
                        }`}
                    />
                    <p className="text-sm font-bold text-foreground">
                      {isAccepting ? 'Accepting online orders' : 'Orders paused'}
                    </p>
                  </div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Last paused: {formatPausedAt(profile?.ordersPausedAt)}
                  </p>
                </div>

                <label
                  htmlFor="order-intake-switch"
                  className="flex items-center justify-between gap-3 rounded-xl sm:rounded-2xl border border-border bg-card px-3 py-3 sm:px-4 sm:py-3 cursor-pointer hover:bg-muted/50 transition-colors"
                >
                  <div className="flex-1">
                    <p className="text-xs font-bold sm:font-black uppercase tracking-wider sm:tracking-[0.2em] text-muted-foreground">
                      Intake
                    </p>
                    <p className="text-sm font-bold text-foreground">
                      {isAccepting ? 'ON' : 'OFF'}
                    </p>
                  </div>
                  <Switch
                    id="order-intake-switch"
                    checked={isAccepting}
                    onCheckedChange={handleOrderIntakeChange}
                    disabled={isLoading || isUpdatingOrderIntake}
                  />
                </label>
              </div>
            </div>
          </section>

          {/* ── 2. Service Window ────────────────────────────────────────── */}
          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <div className="rounded-lg bg-primary/10 p-2 text-primary">
                <Clock3 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-foreground">Service Window</h2>
                <p className="text-sm text-muted-foreground">
                  Shop hours shown on customer storefront
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                  Opens At
                </label>
                <Input
                  type="time"
                  className="h-12 rounded-xl bg-muted/30 border-border font-bold"
                  value={model.openingTime}
                  onChange={(e) => update('openingTime', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                  Closes At
                </label>
                <div className="relative">
                  <Input
                    type="time"
                    className="h-12 rounded-xl bg-muted/30 border-border font-bold"
                    value={model.closingTime}
                    onChange={(e) => update('closingTime', e.target.value)}
                  />
                  {model.closingTime < model.openingTime && (
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-amber-500 uppercase tracking-wider">
                      Next day
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Avg Prep Time */}
            <div className="rounded-2xl border border-border bg-muted/20 p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Timer className="h-4 w-4 text-muted-foreground" />
                    <p className="text-sm font-bold text-foreground">
                      Average Preparation Time
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Estimated time to prepare an order. Shown to customers on
                    the storefront.
                  </p>
                </div>
                <div className="space-y-1.5 sm:w-40 shrink-0">
                  <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                    Prep Time (min)
                  </label>
                  <Input
                    type="number"
                    min="1"
                    max="180"
                    className="h-12 rounded-xl bg-muted/30 border-border font-bold"
                    value={model.avgPrepTimeMins}
                    onChange={(e) =>
                      update('avgPrepTimeMins', parseInt(e.target.value) || 30)
                    }
                  />
                </div>
              </div>
            </div>
          </section>

          {/* ── 3. Order Automation ──────────────────────────────────────── */}
          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <div className="rounded-lg bg-primary/10 p-2 text-primary">
                <Radio className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-foreground">Order Automation</h2>
                <p className="text-sm text-muted-foreground">
                  Control how incoming orders are handled
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-border bg-muted/20 p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-3 w-3 rounded-full ${model.autoAcceptOrders
                          ? 'bg-emerald-500 shadow-[0_0_0_4px_rgba(34,197,94,0.14)]'
                          : 'bg-gray-400 shadow-[0_0_0_4px_rgba(107,114,128,0.14)]'
                          }`}
                      />
                      <p className="text-sm font-bold text-foreground">
                        {model.autoAcceptOrders
                          ? 'New orders move to Preparing automatically.'
                          : 'Orders wait for manual review before Preparing.'}
                      </p>
                    </div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Instantly accept incoming orders and start preparation
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-xl sm:rounded-2xl border border-border bg-card px-3 py-3 sm:px-4 sm:py-3">
                    <div className="flex-1">
                      <p className="text-xs font-bold sm:font-black uppercase tracking-wider sm:tracking-[0.2em] text-muted-foreground">
                        Instant Accept
                      </p>
                      <p className="text-sm font-bold text-foreground">
                        {model.autoAcceptOrders ? 'ON' : 'OFF'}
                      </p>
                    </div>
                    <Switch
                      checked={model.autoAcceptOrders}
                      onCheckedChange={(checked) =>
                        update('autoAcceptOrders', checked)
                      }
                      disabled={isLoading || isSaving}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-border/50">
                    <div>
                      <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                        Quick instruction chips
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Show quick-tap chips (e.g. No onion, Mild spice) on customer item page
                      </p>
                    </div>
                    <Switch
                      checked={model.showInstructionChips}
                      onCheckedChange={(checked) =>
                        update('showInstructionChips', checked)
                      }
                      disabled={isLoading || isSaving}
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ── 4. Delivery & Location ──────────────────────────────────── */}
          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <div className="rounded-lg bg-primary/10 p-2 text-primary">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-foreground">Delivery & Location</h2>
                <p className="text-sm text-muted-foreground">
                  Configure delivery zone and service area
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                  Latitude
                </label>
                <Input
                  type="number"
                  step="0.0001"
                  className="h-12 rounded-xl bg-muted/30 border-border font-bold"
                  value={model.latitude ?? ''}
                  onChange={(e) =>
                    update(
                      'latitude',
                      e.target.value ? parseFloat(e.target.value) : undefined,
                    )
                  }
                  placeholder="e.g., 33.6938"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                  Longitude
                </label>
                <Input
                  type="number"
                  step="0.0001"
                  className="h-12 rounded-xl bg-muted/30 border-border font-bold"
                  value={model.longitude ?? ''}
                  onChange={(e) =>
                    update(
                      'longitude',
                      e.target.value ? parseFloat(e.target.value) : undefined,
                    )
                  }
                  placeholder="e.g., 73.0139"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                Service Radius (km)
              </label>
              <div className="flex items-center gap-3">
                <Input
                  type="number"
                  min="0.5"
                  max="50"
                  step="0.5"
                  className="h-12 rounded-xl bg-muted/30 border-border font-bold w-32"
                  value={model.serviceRadiusKm}
                  onChange={(e) =>
                    update('serviceRadiusKm', parseFloat(e.target.value) || 8)
                  }
                />
                <span className="text-sm text-muted-foreground">km</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Service area distance from your location
              </p>
            </div>
          </section>

          {/* ── 5. Payment Methods ──────────────────────────────────────── */}
          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <div className="rounded-lg bg-primary/10 p-2 text-primary">
                <CreditCard className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-foreground">Payment Methods</h2>
                <p className="text-sm text-muted-foreground">
                  Select which payment options customers can use
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {PAYMENT_METHODS.map((method) => {
                const isChecked = model.enabledPaymentMethods.includes(method);

                return (
                  <div
                    key={method}
                    onClick={() => {
                      if (isLoading || isSaving) return;
                      const methods = isChecked
                        ? model.enabledPaymentMethods.filter((m) => m !== method)
                        : [...model.enabledPaymentMethods, method];
                      update('enabledPaymentMethods', methods);
                    }}
                    className={`flex items-center gap-4 rounded-2xl border-2 p-4 cursor-pointer transition-all ${isChecked
                      ? method === 'cash' ? 'border-amber-500 bg-amber-50/50'
                        : method === 'jazzcash' ? 'border-red-500 bg-red-50/50'
                        : method === 'easypaisa' ? 'border-green-500 bg-green-50/50'
                        : 'bg-primary/5 border-primary shadow-sm'
                      : 'bg-muted/20 border-border hover:bg-muted/40'
                      } ${isLoading || isSaving
                        ? 'opacity-50 pointer-events-none'
                        : ''
                      }`}
                  >
                    <div
                      className={`flex items-center justify-center w-6 h-6 rounded-md border transition-colors ${isChecked
                        ? method === 'cash' ? 'bg-amber-500 border-amber-500 text-white'
                          : method === 'jazzcash' ? 'bg-red-500 border-red-500 text-white'
                          : method === 'easypaisa' ? 'bg-green-500 border-green-500 text-white'
                          : 'bg-primary border-primary text-primary-foreground'
                        : 'bg-card border-input'
                        }`}
                    >
                      {isChecked && <Check className="w-4 h-4" />}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-bold text-foreground capitalize">
                        {method === 'cash' ? 'Cash on Delivery' :
                         method === 'jazzcash' ? 'JazzCash' :
                         method === 'easypaisa' ? 'EasyPaisa' :
                         method}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {method === 'cash' && 'Pay with cash on delivery'}
                        {method === 'jazzcash' && 'JazzCash — Pakistan\'s leading mobile wallet'}
                        {method === 'easypaisa' && 'EasyPaisa — Pakistani payment gateway'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {model.enabledPaymentMethods.length === 0 && (
              <div className="rounded-2xl border border-destructive/20 bg-destructive/10 p-4 animate-in fade-in zoom-in-95">
                <p className="text-sm font-bold text-destructive">
                  At least one payment method is required
                </p>
                <p className="text-xs text-destructive/80 mt-1">
                  Please select a payment option to continue accepting orders.
                </p>
              </div>
            )}

          </section>

          {/* ── 6. Pricing ──────────────────────────────────────────────── */}
          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <div className="rounded-lg bg-primary/10 p-2 text-primary">
                <Percent className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-foreground">Pricing</h2>
                <p className="text-sm text-muted-foreground">
                  Tax, delivery fee, and free-delivery threshold
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                  Tax Rate (%)
                </label>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    className="h-12 rounded-xl bg-muted/30 border-border font-bold"
                    value={model.taxRate * 100}
                    onChange={(e) =>
                      update('taxRate', (parseFloat(e.target.value) || 0) / 100)
                    }
                  />
                  <span className="text-sm text-muted-foreground font-bold">%</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Applied as a percentage of the order subtotal
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                  Delivery Fee (Rs.)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="10"
                  className="h-12 rounded-xl bg-muted/30 border-border font-bold"
                  value={model.deliveryFee}
                  onChange={(e) =>
                    update('deliveryFee', parseFloat(e.target.value) || 0)
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Flat fee charged per delivery order
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                  Free Delivery Above (Rs.)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="50"
                  className="h-12 rounded-xl bg-muted/30 border-border font-bold"
                  value={model.freeDeliveryMin}
                  onChange={(e) =>
                    update('freeDeliveryMin', parseFloat(e.target.value) || 0)
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Orders at or above this amount get free delivery. Set to 0 to
                  always charge the delivery fee.
                </p>
              </div>
            </div>
          </section>

          {/* ── 7. Timezone ─────────────────────────────────────────────── */}
          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <div className="rounded-lg bg-primary/10 p-2 text-primary">
                <Globe className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-foreground">Timezone</h2>
                <p className="text-sm text-muted-foreground">
                  Select your local timezone for reports and scheduling
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                Timezone
              </label>
              {/* FIX: added w-full so the select fills the column correctly */}
              <select
                value={model.timezone}
                onChange={(e) => update('timezone', e.target.value)}
                disabled={isLoading || isSaving}
                className="w-full h-12 rounded-xl bg-muted/30 border border-border px-4 font-bold text-foreground disabled:opacity-50"
              >
                <option value="Asia/Karachi">Asia/Karachi (PKT)</option>
                <option value="Asia/Lahore">Asia/Lahore (PKT)</option>
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="Asia/Dubai">Asia/Dubai (GST)</option>
                <option value="UTC">UTC</option>
              </select>
            </div>
          </section>

          {/* ── 8. Advanced Order Settings ──────────────────────────────── */}
          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <div className="rounded-lg bg-primary/10 p-2 text-primary">
                <Settings className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-foreground">
                  Advanced Order Settings
                </h2>
                <p className="text-sm text-muted-foreground">
                  Fine-tune order handling behavior
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                  Auto-Accept Threshold (orders/hr)
                </label>
                <Input
                  type="number"
                  min="1"
                  max="1000"
                  className="h-12 rounded-xl bg-muted/30 border-border font-bold"
                  value={model.autoAcceptThresholdPerHour}
                  onChange={(e) =>
                    update(
                      'autoAcceptThresholdPerHour',
                      parseInt(e.target.value) || 50,
                    )
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Stop auto-accepting after this many orders/hour
                </p>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                  Max Concurrent Orders
                </label>
                <Input
                  type="number"
                  min="1"
                  max="500"
                  className="h-12 rounded-xl bg-muted/30 border-border font-bold"
                  value={model.maxConcurrentOrders}
                  onChange={(e) =>
                    update(
                      'maxConcurrentOrders',
                      parseInt(e.target.value) || 10,
                    )
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Max items preparing at once
                </p>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                  Rejection Timeout (min)
                </label>
                <Input
                  type="number"
                  min="1"
                  max="60"
                  className="h-12 rounded-xl bg-muted/30 border-border font-bold"
                  value={model.orderRejectionTimeoutMinutes}
                  onChange={(e) =>
                    update(
                      'orderRejectionTimeoutMinutes',
                      parseInt(e.target.value) || 15,
                    )
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Auto-reject if not reviewed
                </p>
              </div>
            </div>

            {/* Min Order Amount */}
            <div className="rounded-2xl border border-border bg-muted/20 p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <ShoppingCart className="h-4 w-4 text-muted-foreground" />
                    <p className="text-sm font-bold text-foreground">
                      Minimum Order Amount
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Orders below this amount will be rejected. Set to 0 to
                    allow any order size.
                  </p>
                </div>
                <div className="space-y-1.5 sm:w-48 shrink-0">
                  <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                    Min Amount (Rs.)
                  </label>
                  <Input
                    type="number"
                    min="0"
                    max="50000"
                    step="50"
                    className="h-12 rounded-xl bg-muted/30 border-border font-bold"
                    value={model.minOrderAmount}
                    onChange={(e) =>
                      update('minOrderAmount', parseInt(e.target.value) || 0)
                    }
                  />
                </div>
              </div>
            </div>
          </section>

          {/* ── 9. Loyalty Program ──────────────────────────────────────── */}
          <PlanFeatureGate feature="loyaltyProgram">
          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <div className="rounded-lg bg-primary/10 p-2 text-primary">
                <Gift className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-foreground">Loyalty Program</h2>
                <p className="text-sm text-muted-foreground">
                  Reward repeat customers with points
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-muted/20 p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-5 sm:mb-6">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-foreground">
                    Enable Loyalty Program
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Let customers earn points on orders
                  </p>
                </div>
                <Switch
                  checked={model.enableLoyaltyProgram}
                  onCheckedChange={(checked) =>
                    update('enableLoyaltyProgram', checked)
                  }
                  disabled={isLoading || isSaving}
                />
              </div>

              {model.enableLoyaltyProgram && (
                <div className="space-y-4 border-t border-border pt-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                        Points Per Rupee (Earn Rate)
                      </label>
                      <Input
                        type="number"
                        min="0.01"
                        max="1.0"
                        step="0.01"
                        className="h-12 rounded-xl bg-card border-border font-bold"
                        value={model.pointsPerRupee}
                        onChange={(e) =>
                          update(
                            'pointsPerRupee',
                            parseFloat(e.target.value) || 0.04,
                          )
                        }
                      />
                      <p className="text-xs text-muted-foreground">
                        Recommended: 0.04 (1 point per ₨25)
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                        Min Order Amount (₨)
                      </label>
                      <Input
                        type="number"
                        min="100"
                        max="5000"
                        className="h-12 rounded-xl bg-card border-border font-bold"
                        value={model.loyaltyMinOrderValue}
                        onChange={(e) =>
                          update(
                            'loyaltyMinOrderValue',
                            parseInt(e.target.value) || 800,
                          )
                        }
                      />
                      <p className="text-xs text-muted-foreground">
                        Only orders ≥ ₨{model.loyaltyMinOrderValue} earn points
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                        Points to Redeem
                      </label>
                      <Input
                        type="number"
                        min="100"
                        max="5000"
                        className="h-12 rounded-xl bg-card border-border font-bold"
                        value={model.pointsRedemptionThreshold}
                        onChange={(e) =>
                          update(
                            'pointsRedemptionThreshold',
                            parseInt(e.target.value) || 500,
                          )
                        }
                      />
                      <p className="text-xs text-muted-foreground">
                        Customer needs this many points to redeem
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                        Discount Value (₨)
                      </label>
                      <Input
                        type="number"
                        min="50"
                        max="5000"
                        className="h-12 rounded-xl bg-card border-border font-bold"
                        value={model.pointsRedemptionValue}
                        onChange={(e) =>
                          update(
                            'pointsRedemptionValue',
                            parseInt(e.target.value) || 150,
                          )
                        }
                      />
                      <p className="text-xs text-muted-foreground">
                        Rupees customer gets when redeeming
                      </p>
                    </div>
                  </div>

                  {/* Economics breakdown */}
                  <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 space-y-2">
                    <p className="text-xs font-black text-blue-700 uppercase tracking-widest">
                      Loyalty Economics
                    </p>
                    <div className="text-xs space-y-1.5">
                      <div className="flex justify-between text-blue-700">
                        <span>₨1,600 order earns:</span>
                        <span className="font-bold">
                          {loyaltyEconomics.pointsFromSample} points
                        </span>
                      </div>
                      <div className="flex justify-between text-blue-700">
                        <span>Customer needs to spend:</span>
                        <span className="font-bold">
                          ₨{loyaltyEconomics.spendNeeded.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between text-blue-700">
                        <span>To get discount of:</span>
                        <span className="font-bold">
                          ₨{model.pointsRedemptionValue}
                        </span>
                      </div>
                      <div className="border-t border-blue-500/20 pt-1.5 mt-1.5 flex justify-between font-bold text-blue-900">
                        <span>Effective Discount Rate (EDR):</span>
                        <span>{loyaltyEconomics.edr}%</span>
                      </div>
                      <p
                        className={`text-xs pt-1.5 ${loyaltyEconomics.edrHealthy
                          ? 'text-blue-600'
                          : 'text-amber-600'
                          }`}
                      >
                        {loyaltyEconomics.edrHealthy ? 'ℹ️' : '⚠️'} Healthy
                        range for small shops: 1.5–3.5% EDR. Current:{' '}
                        {loyaltyEconomics.edr}%
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
          </PlanFeatureGate>

          {/* ── Save bar ─────────────────────────────────────────────────── */}
          <div className="fixed bottom-14 sm:bottom-4 left-0 right-0 z-40 sm:z-10 sm:relative flex flex-col sm:flex-row justify-end gap-2 sm:gap-3 p-2 sm:p-4 sm:rounded-2xl bg-card/95 sm:bg-card/80 backdrop-blur-md sm:border sm:border-border sm:shadow-lg">
            <Button
              type="button"
              variant="outline"
              className="h-10 sm:h-12 px-4 sm:px-6 rounded-lg sm:rounded-xl font-bold border-border"
              onClick={reset}
               disabled={!isDirty || isLoading || isSaving || isSavingTaxDelivery}
             >
               <RotateCcw className="mr-1.5 sm:mr-2 h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="sm:hidden text-xs">Reset</span>
              <span className="hidden sm:inline">Reset</span>
            </Button>
            <Button
              className="h-10 sm:h-12 px-6 sm:px-8 rounded-lg sm:rounded-xl font-bold bg-primary text-primary-foreground shadow-lg"
              disabled={
                !isDirty ||
                model.enabledPaymentMethods.length === 0 ||
                isLoading ||
                isSaving ||
                isSavingTaxDelivery
              }
              onClick={handleApply}
            >
              {isSaving ? (
                <ButtonLoadingContent label="Saving..." />
              ) : (
                <>
                  <Save className="mr-1.5 sm:mr-2 h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span className="sm:hidden text-xs">Save</span>
                  <span className="hidden sm:inline">Apply Settings</span>
                </>
              )}
            </Button>
          </div>

        </div>
      </div>

      {/* ── Pause confirmation dialog ─────────────────────────────────────── */}
      <AlertDialog open={pauseDialogOpen} onOpenChange={handlePauseDialogOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Pause online orders?</AlertDialogTitle>
            <AlertDialogDescription>
              Customers can still view your shop, but no new orders will be
              accepted until you turn intake back on.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={isUpdatingOrderIntake}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmPauseOrders}
              disabled={isUpdatingOrderIntake}
            >
              {isUpdatingOrderIntake ? 'Pausing…' : 'Pause orders'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}