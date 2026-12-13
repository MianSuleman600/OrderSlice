'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { format } from 'date-fns';
import { useState } from 'react';
import { ArrowLeft, Building2, Package, ShoppingCart, Image, Loader2, Check, X, ShieldAlert, ShieldCheck, XCircle, Play, Pause, Gift } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useShopDetail } from '@/hooks/useShopDetail';
import { useUpdateShopStatus, useUpdateShopOrderIntake } from '@/hooks/useUpdateShopStatus';
import { useShopLoyaltyConfig, useUpdateShopLoyaltyConfig } from '@/hooks/useShopLoyaltyConfig';
import ShopBillingPanel from '@/features/billing/components/ShopBillingPanel';
import OnboardingChecklist from '@/features/shops/components/OnboardingChecklist';

const TIER_LABELS: Record<string, string> = {
  hybrid: 'Monthly Hybrid',
  monthly: 'Monthly',
  yearly: 'Yearly',
  lifetime: 'Lifetime',
};

function formatLimit(value: number): string {
  return value === -1 ? 'Unlimited' : String(value);
}

export default function ShopDetailPage() {
  const params = useParams();
  const shopId = params.shopId as string;
  const { data: shop, isLoading, isError } = useShopDetail(shopId);
  const updateStatus = useUpdateShopStatus(shopId);
  const updateIntake = useUpdateShopOrderIntake(shopId);
  const { data: loyaltyConfig, isLoading: isLoyaltyLoading } = useShopLoyaltyConfig(shopId);
  const updateLoyalty = useUpdateShopLoyaltyConfig(shopId);
  const [loyaltyDraft, setLoyaltyDraft] = useState<Record<string, unknown>>({});

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError || !shop) {
    return (
      <div className="space-y-4">
        <p className="text-destructive">Failed to load shop details</p>
        <Button variant="outline" asChild>
          <Link href="/shops"><ArrowLeft className="h-4 w-4 mr-1" /> Back to Shops</Link>
        </Button>
      </div>
    );
  }

  const sub = shop.subscription;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" asChild>
            <Link href="/shops"><ArrowLeft className="h-4 w-4 mr-1" /> Back</Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold">{shop.name}</h1>
            <p className="text-muted-foreground">Shop Detail / {shop.id.slice(0, 8)}</p>
          </div>
        </div>

        {/* ── Admin Actions ── */}
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {/* Order intake toggle */}
          <Button
            variant="outline"
            size="sm"
            disabled={updateIntake.isPending}
            onClick={() => updateIntake.mutate(!shop.isAcceptingOrders)}
          >
            {updateIntake.isPending
              ? <Loader2 className="h-4 w-4 animate-spin mr-1" />
              : shop.isAcceptingOrders
                ? <Pause className="h-4 w-4 mr-1" />
                : <Play className="h-4 w-4 mr-1" />}
            {shop.isAcceptingOrders ? 'Pause Orders' : 'Resume Orders'}
          </Button>

          {/* Status controls */}
          {shop.status !== 'active' && (
            <Button
              size="sm"
              variant="outline"
              className="text-green-600 border-green-600 hover:bg-green-50"
              disabled={updateStatus.isPending}
              onClick={() => updateStatus.mutate('active')}
            >
              {updateStatus.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ShieldCheck className="h-4 w-4 mr-1" />}
              Activate
            </Button>
          )}
          {shop.status !== 'suspended' && (
            <Button
              size="sm"
              variant="outline"
              className="text-yellow-600 border-yellow-600 hover:bg-yellow-50"
              disabled={updateStatus.isPending}
              onClick={() => updateStatus.mutate('suspended')}
            >
              {updateStatus.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ShieldAlert className="h-4 w-4 mr-1" />}
              Suspend
            </Button>
          )}
          {shop.status !== 'closed' && (
            <Button
              size="sm"
              variant="destructive"
              disabled={updateStatus.isPending}
              onClick={() => {
                if (confirm(`Close "${shop.name}"? This will prevent all new orders.`)) {
                  updateStatus.mutate('closed');
                }
              }}
            >
              {updateStatus.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <XCircle className="h-4 w-4 mr-1" />}
              Close Shop
            </Button>
          )}
        </div>
      </div>

      <OnboardingChecklist key={shopId} shopId={shopId} />
      <ShopBillingPanel key={`billing-${shopId}`} shopId={shopId} />

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <Badge variant={shop.status === 'active' ? 'default' : shop.status === 'suspended' ? 'destructive' : 'secondary'}>
              {shop.status}
            </Badge>
            <p className="text-xs text-muted-foreground mt-2">
              {shop.isAcceptingOrders ? 'Accepting orders' : 'Orders paused'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Orders</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{shop.counts.orders}</p>
            <p className="text-xs text-muted-foreground">Total orders placed</p>
            {sub && (
              <p className="text-xs text-muted-foreground mt-1">
                {sub.planTier} plan &middot; {sub.orderCount} this cycle
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Menu Items</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{shop.counts.menuItems}</p>
            <p className="text-xs text-muted-foreground">
              {sub ? `Max: ${formatLimit(sub.effectiveLimits.maxMenuItems)}` : 'No plan assigned'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Banners</CardTitle>
            <Image className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{shop.counts.banners}</p>
            <p className="text-xs text-muted-foreground">
              {sub ? `Max: ${formatLimit(sub.effectiveLimits.maxBanners)}` : 'No plan assigned'}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Shop Profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div><span className="text-sm text-muted-foreground">Owner:</span> <span className="text-sm font-medium">{shop.owner.fullName}</span></div>
            <div><span className="text-sm text-muted-foreground">Email:</span> <span className="text-sm">{shop.owner.email}</span></div>
            <div><span className="text-sm text-muted-foreground">City:</span> <span className="text-sm">{shop.profile?.city ?? 'N/A'}</span></div>
            <div><span className="text-sm text-muted-foreground">Cuisine:</span> <span className="text-sm">{shop.profile?.cuisineType ?? 'N/A'}</span></div>
            <div><span className="text-sm text-muted-foreground">Rating:</span> <span className="text-sm">{shop.profile?.avgRating ?? 0} / 5 ({shop.profile?.totalReviews ?? 0} reviews)</span></div>
            <div><span className="text-sm text-muted-foreground">Created:</span> <span className="text-sm">{format(new Date(shop.createdAt), 'PP')}</span></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Plan & Limits</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {sub ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Tier</span>
                  <Badge variant="default">{TIER_LABELS[sub.planTier] ?? sub.planTier}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Status</span>
                  {sub.planTier === 'hybrid'
                    ? <Badge variant="outline">See shop billing</Badge>
                    : <Badge variant={sub.status === 'active' ? 'default' : 'secondary'}>{sub.status}</Badge>}
                </div>
                <div className="border-t pt-2 mt-2">
                  <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wider">Resource Limits</p>
                  {([
                    ['Banners', sub.effectiveLimits.maxBanners, sub.overrideLimits.maxBanners],
                    ['Menu Items', sub.effectiveLimits.maxMenuItems, sub.overrideLimits.maxMenuItems],
                    ['Categories', sub.effectiveLimits.maxCategories, sub.overrideLimits.maxCategories],
                    ['Inventory Items', sub.effectiveLimits.maxInventoryItems, sub.overrideLimits.maxInventoryItems],
                    ['Orders / Day', sub.effectiveLimits.maxOrdersPerDay, sub.overrideLimits.maxOrdersPerDay],
                    ['Team Members', sub.effectiveLimits.maxTeamMembers, sub.overrideLimits.maxTeamMembers],
                  ] as const).map(([label, value, override]) => (
                    <div key={label} className="flex items-center justify-between text-sm py-1">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-medium">
                        {formatLimit(value)}
                        {override !== null && (
                          <span className="text-xs text-yellow-500 ml-1">(overridden)</span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="border-t pt-2 mt-2">
                  <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wider">Features</p>
                  {([
                    ['Push Notifications', sub.effectiveFeatures.pushNotifications],
                    ['Online Payments', sub.effectiveFeatures.onlinePayments],
                    ['Advanced Reports', sub.effectiveFeatures.advancedReports],
                    ['Loyalty Program', sub.effectiveFeatures.loyaltyProgram],
                  ] as const).map(([label, enabled]) => (
                    <div key={label} className="flex items-center justify-between text-sm py-1">
                      <span className="text-muted-foreground">{label}</span>
                      {enabled ? (
                        <Check className="h-4 w-4 text-green-500" />
                      ) : (
                        <X className="h-4 w-4 text-red-400" />
                      )}
                    </div>
                  ))}
                </div>
                {sub.overrideLimits.maxBanners !== null && (
                  <p className="text-xs text-yellow-500 mt-2">
                    * Some limits have been overridden by admin
                  </p>
                )}
              </>
            ) : <p className="text-sm text-muted-foreground">No subscription assigned</p>}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Resource Usage</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {([
              ['Banners', shop.usage.banners.used, shop.usage.banners.limit],
              ['Menu Items', shop.usage.menuItems.used, shop.usage.menuItems.limit],
              ['Categories', shop.usage.categories.used, shop.usage.categories.limit],
              ['Inventory Items', shop.usage.inventoryItems.used, shop.usage.inventoryItems.limit],
              ['Orders Today', shop.usage.ordersToday.used, shop.usage.ordersToday.limit],
              ['Team Members', shop.usage.teamMembers.used, shop.usage.teamMembers.limit],
            ] as const).map(([label, used, limit]) => {
              const pct = limit > 0 ? Math.round((used / limit) * 100) : 0;
              const isOver = limit !== -1 && used >= limit;
              return (
                <div key={label}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="text-muted-foreground">{label}</span>
                    <span className={isOver ? 'text-destructive font-bold' : ''}>
                      {used} / {formatLimit(limit)}
                    </span>
                  </div>
                  {limit !== -1 && (
                    <div className="w-full bg-muted rounded-full h-2">
                      <div
                        className={`h-2 rounded-full transition-all ${isOver ? 'bg-destructive' : pct > 80 ? 'bg-yellow-500' : 'bg-primary'}`}
                        style={{ width: `${Math.min(pct, 100)}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* ── Loyalty Config ── */}
      <Card>
        <CardHeader className="flex flex-row items-center gap-3 pb-4">
          <Gift className="h-5 w-5 text-primary shrink-0" />
          <CardTitle>Loyalty Program Config</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoyaltyLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </div>
          ) : loyaltyConfig ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-sm font-semibold">Enable Loyalty Program</Label>
                  <p className="text-xs text-muted-foreground mt-0.5">Allow customers to earn and redeem points</p>
                </div>
                <Switch
                  checked={loyaltyDraft.enableLoyaltyProgram !== undefined ? Boolean(loyaltyDraft.enableLoyaltyProgram) : loyaltyConfig.enableLoyaltyProgram}
                  onCheckedChange={(v) => setLoyaltyDraft((d) => ({ ...d, enableLoyaltyProgram: v }))}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="pointsPerRupee" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Points per Rupee</Label>
                  <Input
                    id="pointsPerRupee"
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    defaultValue={loyaltyConfig.pointsPerRupee}
                    onChange={(e) => setLoyaltyDraft((d) => ({ ...d, pointsPerRupee: parseFloat(e.target.value) || 0 }))}
                    className="h-9"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="loyaltyMinOrderValue" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Min Order Value (PKR)</Label>
                  <Input
                    id="loyaltyMinOrderValue"
                    type="number"
                    min="0"
                    defaultValue={loyaltyConfig.loyaltyMinOrderValue}
                    onChange={(e) => setLoyaltyDraft((d) => ({ ...d, loyaltyMinOrderValue: parseFloat(e.target.value) || 0 }))}
                    className="h-9"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pointsRedemptionThreshold" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Redemption Threshold (pts)</Label>
                  <Input
                    id="pointsRedemptionThreshold"
                    type="number"
                    min="1"
                    defaultValue={loyaltyConfig.pointsRedemptionThreshold}
                    onChange={(e) => setLoyaltyDraft((d) => ({ ...d, pointsRedemptionThreshold: parseInt(e.target.value) || 1 }))}
                    className="h-9"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pointsRedemptionValue" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Redemption Value (PKR)</Label>
                  <Input
                    id="pointsRedemptionValue"
                    type="number"
                    min="0"
                    defaultValue={loyaltyConfig.pointsRedemptionValue}
                    onChange={(e) => setLoyaltyDraft((d) => ({ ...d, pointsRedemptionValue: parseFloat(e.target.value) || 0 }))}
                    className="h-9"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  size="sm"
                  disabled={Object.keys(loyaltyDraft).length === 0 || updateLoyalty.isPending}
                  onClick={() => {
                    if (Object.keys(loyaltyDraft).length === 0) return;
                    updateLoyalty.mutate(loyaltyDraft as any, {
                      onSuccess: () => setLoyaltyDraft({}),
                    });
                  }}
                >
                  {updateLoyalty.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                  Save Changes
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Shop settings not initialised yet.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Plan History</CardTitle>
        </CardHeader>
        <CardContent>
          {shop.planHistory.length > 0 ? (
            <div className="space-y-2">
              {shop.planHistory.map((h) => (
                <div key={h.id} className="flex items-center justify-between text-sm border-b pb-2">
                  <span>{h.fromTier ? TIER_LABELS[h.fromTier] ?? h.fromTier : '-'} &rarr; {TIER_LABELS[h.toTier] ?? h.toTier}</span>
                  <span className="text-muted-foreground capitalize">{h.reason.replace(/_/g, ' ')}</span>
                  <span className="text-xs text-muted-foreground">{format(new Date(h.createdAt), 'PP pp')}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No plan changes recorded</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
