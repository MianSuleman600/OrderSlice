'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { format } from 'date-fns';
import { ArrowLeft, Building2, Package, ShoppingCart, Image, Loader2, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useShopDetail } from '@/hooks/useShopDetail';

const TIER_LABELS: Record<string, string> = {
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
      <div className="flex items-center gap-4">
        <Button variant="outline" size="sm" asChild>
          <Link href="/shops"><ArrowLeft className="h-4 w-4 mr-1" /> Back</Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold">{shop.name}</h1>
          <p className="text-muted-foreground">Shop Detail / {shop.id.slice(0, 8)}</p>
        </div>
      </div>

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
                  <Badge variant={sub.status === 'active' ? 'default' : 'secondary'}>{sub.status}</Badge>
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
