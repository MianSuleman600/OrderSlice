'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { format } from 'date-fns';
import { ArrowLeft, Building2, Package, ShoppingCart, Image, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useShopDetail } from '@/hooks/useShopDetail';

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
              {shop.plan ? `Max: ${shop.plan.maxMenuItems}` : 'No plan assigned'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Banners</CardTitle>
            <Image className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{shop.counts.banners}</p>
            <p className="text-xs text-muted-foreground">Active banners</p>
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
            {shop.plan ? (
              <>
                <div><span className="text-sm text-muted-foreground">Tier:</span> <Badge variant="default">{shop.plan.tier}</Badge></div>
                <div><span className="text-sm text-muted-foreground">Max Orders/Day:</span> <span className="text-sm">{shop.plan.maxOrdersPerDay}</span></div>
                <div><span className="text-sm text-muted-foreground">Trial:</span> <span className="text-sm">{shop.plan.isOnTrial ? 'Active' : 'Inactive'}</span></div>
                <div><span className="text-sm text-muted-foreground">Grace Until:</span> <span className="text-sm">{shop.plan.gracePeriodUntil ? format(new Date(shop.plan.gracePeriodUntil), 'PP') : 'None'}</span></div>
              </>
            ) : <p className="text-sm text-muted-foreground">No plan assigned</p>}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Plan History</CardTitle>
        </CardHeader>
        <CardContent>
          {shop.planHistory.length > 0 ? (
            <div className="space-y-2">
              {shop.planHistory.map((h) => (
                <div key={h.id} className="flex items-center justify-between text-sm border-b pb-2">
                  <span>{h.fromTier ?? '-'} → {h.toTier}</span>
                  <span className="text-muted-foreground">{h.reason}</span>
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
