'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, Save, Trash2, Clock, CheckCircle, XCircle, AlertTriangle, Ban, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { apiGet, apiPatch, apiPut, apiPost, apiDelete } from '@/lib/api';
import { formatCurrencyPKR } from '@/lib/formatters';
import toast from 'react-hot-toast';
import ShopBillingPanel from '@/features/billing/components/ShopBillingPanel';
import HybridRenewalsQueue from '@/features/billing/components/HybridRenewalsQueue';

type ShopSub = {
  id: string;
  shopId: string;
  planId: string;
  status: string;
  orderCount: number;
  shop: {
    profile: {
      shopName: string;
    };
  };
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type SubscriptionsResponse = {
  subscriptions: ShopSub[];
  pagination: Pagination;
};

type PlanDef = {
  id: string;
  name: string;
  monthlyPrice: number;
  yearlyPrice: number;
  lifetimePrice: number;
};

const LIMIT_LABELS: Record<string, string> = {
  maxBanners: 'Banners',
  maxMenuItems: 'Menu Items',
  maxCategories: 'Categories',
  maxOrdersPerDay: 'Daily Orders',
  maxTeamMembers: 'Team Members',
};

const STATUS_META: Record<string, { label: string; icon: typeof CheckCircle; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  active:    { label: 'Active',       icon: CheckCircle,    variant: 'default' },
  past_due:  { label: 'Overdue',      icon: AlertTriangle,  variant: 'secondary' },
  cancelled: { label: 'Cancelled',    icon: Ban,            variant: 'destructive' },
  expired:   { label: 'Expired',      icon: XCircle,        variant: 'outline' },
  trialing:  { label: 'Trial',        icon: CheckCircle,    variant: 'secondary' },
};

export default function SubscriptionsPage() {
  const queryClient = useQueryClient();
  const [view, setView] = useState<'subscriptions' | 'renewals'>('subscriptions');
  const [billingShop, setBillingShop] = useState<{ shopId: string; shopName?: string } | null>(null);
  const [selectedShop, setSelectedShop] = useState<ShopSub | null>(null);
  const [action, setAction] = useState<'limits' | 'grace' | 'cancel' | null>(null);
  const [pendingPlanChange, setPendingPlanChange] = useState<{ sub: ShopSub; newPlanId: string } | null>(null);
  const [graceDays, setGraceDays] = useState(7);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);

  const { data, isLoading, isError } = useQuery<SubscriptionsResponse>({
    queryKey: ['subscriptions', page, limit],
    queryFn: () => apiGet<SubscriptionsResponse>('/subscriptions', { page, limit }),
    enabled: view === 'subscriptions',
  });

  const subscriptions = data?.subscriptions;
  const pagination = data?.pagination;

  const { data: plans } = useQuery<PlanDef[]>({
    queryKey: ['plan-definitions'],
    queryFn: () => apiGet<PlanDef[]>('/plans/definitions'),
    enabled: view === 'subscriptions',
  });

  const assignPlanMutation = useMutation({
    mutationFn: ({ shopId, planId }: { shopId: string; planId: string }) =>
      apiPut(`/plans/${shopId}`, { tier: planId }),
    onSuccess: () => {
      toast.success('Plan changed successfully');
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateLimitsMutation = useMutation({
    mutationFn: ({ shopId, data }: { shopId: string; data: Record<string, unknown> }) =>
      apiPatch(`/plans/${shopId}/limits`, data),
    onSuccess: () => {
      toast.success('Resource limits updated');
      setSelectedShop(null);
      setAction(null);
      setOverrides({});
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const grantGraceMutation = useMutation({
    mutationFn: ({ shopId, days }: { shopId: string; days: number }) =>
      apiPost(`/plans/${shopId}/grace`, { graceDays: days }),
    onSuccess: () => {
      toast.success('Extra time granted');
      setSelectedShop(null);
      setAction(null);
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const cancelSubscriptionMutation = useMutation({
    mutationFn: (shopId: string) => apiDelete(`/subscriptions/${shopId}`),
    onSuccess: () => {
      toast.success('Subscription cancelled');
      setSelectedShop(null);
      setAction(null);
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const getPlanName = (planId: string) => plans?.find((p) => p.id === planId)?.name ?? planId;

  const handlePlanChange = (shopId: string, newPlanId: string) => {
    if (newPlanId === '_') return;
    const shop = subscriptions?.find((s) => s.id === shopId);
    if (!shop) return;
    const currentPlan = shop.planId;
    if (newPlanId === currentPlan) return;
    // Changing a paying shop's plan is high-impact (affects billing & limits):
    // require explicit confirmation rather than firing on select.
    setPendingPlanChange({ sub: shop, newPlanId });
  };

  return (
    <div className="space-y-6">
      <Dialog open={Boolean(billingShop)} onOpenChange={open => { if (!open) setBillingShop(null); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{billingShop?.shopName ?? 'Shop subscription'}</DialogTitle>
            <DialogDescription>Manage online ordering charges and payments for this shop.</DialogDescription>
          </DialogHeader>
          {billingShop && <ShopBillingPanel key={billingShop.shopId} shopId={billingShop.shopId} />}
        </DialogContent>
      </Dialog>
      {/* Page header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Subscriptions</h1>
        <p className="text-muted-foreground mt-1">
          View all shops, change their plan, adjust resource limits, or cancel a subscription.
        </p>
      </div>

      <div role="group" aria-label="Subscription views" className="flex flex-wrap gap-2">
        <Button variant={view === 'subscriptions' ? 'default' : 'outline'} aria-pressed={view === 'subscriptions'}
          onClick={() => setView('subscriptions')}>All subscriptions</Button>
        <Button variant={view === 'renewals' ? 'default' : 'outline'} aria-pressed={view === 'renewals'}
          onClick={() => setView('renewals')}>Hybrid Renewals</Button>
      </div>
      {view === 'renewals' && <HybridRenewalsQueue onOpenBilling={setBillingShop} />}

      <div hidden={view !== 'subscriptions'} className="space-y-6">
      {/* Loading */}
      {isLoading && (
        <Card>
          <CardContent className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </CardContent>
        </Card>
      )}

      {/* Error */}
      {isError && (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-destructive font-medium">Could not load subscriptions</p>
            <p className="text-sm text-muted-foreground mt-1">Refresh the page or try again later.</p>
          </CardContent>
        </Card>
      )}

      {/* Empty */}
      {!isLoading && !isError && (!subscriptions || subscriptions.length === 0) && (
        <Card>
          <CardContent className="py-16 text-center">
            <p className="text-muted-foreground text-lg">No subscriptions yet</p>
            <p className="text-sm text-muted-foreground mt-1">Subscriptions appear here once shops register.</p>
          </CardContent>
        </Card>
      )}

      {/* Table */}
      {!isLoading && !isError && subscriptions && subscriptions.length > 0 && (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[200px]">Shop</TableHead>
                  <TableHead className="w-[140px]">Current Plan</TableHead>
                  <TableHead className="w-[100px]">Status</TableHead>
                  <TableHead className="w-[80px]">Orders</TableHead>
                  <TableHead className="w-[180px]">Change Plan</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subscriptions.map((sub) => {
                  const currentPlanId = sub.planId;
                  const isHybrid = currentPlanId === 'hybrid';
                  const meta = STATUS_META[sub.status] ?? { label: sub.status, icon: XCircle, variant: 'outline' as const };
                  const StatusIcon = meta.icon;

                  return (
                    <TableRow key={sub.id}>
                      {/* Shop name */}
                      <TableCell className="font-medium">
                        {sub.shop?.profile?.shopName ?? sub.shopId.slice(0, 8)}
                      </TableCell>

                      {/* Current plan badge */}
                      <TableCell>
                        <Badge variant="outline" className="font-mono text-xs">
                          {getPlanName(currentPlanId)}
                        </Badge>
                      </TableCell>

                      {/* Status badge */}
                      <TableCell>
                        <Badge variant={isHybrid ? 'outline' : meta.variant} className="gap-1">
                          <StatusIcon className="h-3 w-3" />
                          {isHybrid ? 'See billing' : meta.label}
                        </Badge>
                      </TableCell>

                      {/* Order count */}
                      <TableCell className="text-muted-foreground text-sm">
                        {sub.orderCount}
                      </TableCell>

                      {/* Plan changer */}
                      <TableCell>
                        {!isHybrid && plans && plans.length > 0 && (
                          <Select
                            value={currentPlanId}
                            onValueChange={(v) => handlePlanChange(sub.id, v)}
                            disabled={assignPlanMutation.isPending}
                          >
                            <SelectTrigger className="w-40 h-8 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {plans.filter(p => p.id !== 'hybrid').map((p) => (
                                <SelectItem key={p.id} value={p.id}>
                                  {p.name}
                                  {p.monthlyPrice > 0 && ` (${formatCurrencyPKR(p.monthlyPrice)}/mo)`}
                                  {p.yearlyPrice > 0 && ` (${formatCurrencyPKR(p.yearlyPrice)}/yr)`}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      </TableCell>

                      {/* Action buttons */}
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setBillingShop({ shopId: sub.shopId, shopName: sub.shop?.profile?.shopName })}>Billing</Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            title="Adjust resource limits (banners, menu items, etc.)"
                            onClick={() => { setSelectedShop(sub); setAction('limits'); }}
                          >
                            <Save className="h-3.5 w-3.5 mr-1" /> Limits
                          </Button>
                          {!isHybrid && <Button
                            variant="ghost"
                            size="sm"
                            title="Give the shop extra days before their plan expires"
                            onClick={() => { setSelectedShop(sub); setAction('grace'); setGraceDays(7); }}
                          >
                            <Clock className="h-3.5 w-3.5 mr-1" /> Extend
                          </Button>}
                          {!isHybrid && sub.status !== 'cancelled' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              title="Cancel this shop's subscription"
                              onClick={() => { setSelectedShop(sub); setAction('cancel'); }}
                            >
                              <Trash2 className="h-3.5 w-3.5 mr-1" /> Cancel
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            {pagination && pagination.total > 0 && (
              <div className="flex items-center justify-between border-t p-4">
                <p className="text-sm text-muted-foreground">
                  Showing {(pagination.page - 1) * pagination.limit + 1}
                  &ndash;
                  {Math.min(pagination.page * pagination.limit, pagination.total)}
                  {' '}of{' '}
                  {pagination.total} subscriptions
                </p>
                <div className="flex items-center gap-2">
                  <select
                    value={limit}
                    onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
                    className="h-8 rounded-md border border-input bg-background px-2 text-sm"
                  >
                    <option value={25}>25 / page</option>
                    <option value={50}>50 / page</option>
                    <option value={100}>100 / page</option>
                  </select>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" /> Prev
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  >
                    Next <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
      </div>

      {/* ──────────────────────────────────────────────── */}
      {/* ACTION: Edit resource limits */}
      {/* ──────────────────────────────────────────────── */}
      <Dialog open={action === 'limits' && !!selectedShop} onOpenChange={(o) => { if (!o) { setAction(null); setSelectedShop(null); setOverrides({}); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Override limits for {selectedShop?.shop?.profile?.shopName}</DialogTitle>
            <DialogDescription>
              These overrides replace the plan&apos;s default limits. Leave a field empty to keep the default.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-2">
            {['maxBanners', 'maxMenuItems', 'maxCategories', 'maxInventoryItems', 'maxOrdersPerDay', 'maxTeamMembers'].map((key) => (
              <div key={key} className="space-y-1">
                <Label className="text-xs">{LIMIT_LABELS[key] ?? key}</Label>
                <Input
                  type="number"
                  min={-1}
                  placeholder="Default"
                  value={overrides[key] ?? ''}
                  onChange={(e) => setOverrides((prev) => ({ ...prev, [key]: e.target.value }))}
                />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAction(null); setSelectedShop(null); setOverrides({}); }}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!selectedShop) return;
                const data: Record<string, unknown> = {};
                for (const [k, v] of Object.entries(overrides)) {
                  if (v === '' || v === undefined || v === null) continue;
                  const num = Number(v);
                  if (!Number.isFinite(num) || num < -1) {
                    toast.error(`${LIMIT_LABELS[k] ?? k} must be -1 (unlimited) or 0 or greater`);
                    return;
                  }
                  data[k] = num;
                }
                if (Object.keys(data).length === 0) {
                  toast.error('Enter at least one limit value');
                  return;
                }
                updateLimitsMutation.mutate({ shopId: selectedShop.shopId, data });
              }}
              disabled={updateLimitsMutation.isPending}
            >
              <Save className="h-4 w-4 mr-1" /> Save Limits
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ──────────────────────────────────────────────── */}
      {/* ACTION: Grant grace period */}
      {/* ──────────────────────────────────────────────── */}
      <Dialog open={action === 'grace' && !!selectedShop} onOpenChange={(o) => { if (!o) { setAction(null); setSelectedShop(null); } }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Give more time to {selectedShop?.shop?.profile?.shopName}</DialogTitle>
            <DialogDescription>
              Extend the subscription end date by a few days. Useful when a shop needs extra time to pay.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Label htmlFor="grace-days">Extra days (1 – 90)</Label>
            <Input
              id="grace-days"
              type="number"
              min={1}
              max={90}
              value={graceDays}
              onChange={(e) => setGraceDays(Math.min(90, Math.max(1, Number(e.target.value) || 1)))}
            />
            <p className="text-xs text-muted-foreground">
              The subscription period will be extended by <strong>{graceDays}</strong> day{graceDays > 1 ? 's' : ''}.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAction(null); setSelectedShop(null); }}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (selectedShop) grantGraceMutation.mutate({ shopId: selectedShop.shopId, days: graceDays });
              }}
              disabled={grantGraceMutation.isPending}
            >
              <Clock className="h-4 w-4 mr-1" /> Grant {graceDays} Days
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ──────────────────────────────────────────────── */}
      {/* ACTION: Confirm plan change */}
      {/* ──────────────────────────────────────────────── */}
      <Dialog open={!!pendingPlanChange} onOpenChange={(o) => { if (!o) setPendingPlanChange(null); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Change plan for {pendingPlanChange?.sub.shop?.profile?.shopName}?</DialogTitle>
            <DialogDescription>
              This moves the shop from <strong>{getPlanName(pendingPlanChange?.sub.planId ?? '')}</strong> to{' '}
              <strong>{getPlanName(pendingPlanChange?.newPlanId ?? '')}</strong>. Their billing and resource
              limits will change immediately.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingPlanChange(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!pendingPlanChange) return;
                assignPlanMutation.mutate(
                  { shopId: pendingPlanChange.sub.shopId, planId: pendingPlanChange.newPlanId },
                  { onSettled: () => setPendingPlanChange(null) },
                );
              }}
              disabled={assignPlanMutation.isPending}
            >
              Confirm change
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ──────────────────────────────────────────────── */}
      {/* ACTION: Cancel subscription */}
      {/* ──────────────────────────────────────────────── */}
      <Dialog open={action === 'cancel' && !!selectedShop} onOpenChange={(o) => { if (!o) { setAction(null); setSelectedShop(null); } }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Cancel {selectedShop?.shop?.profile?.shopName}&apos;s subscription?</DialogTitle>
            <DialogDescription>
              The shop will lose access to their plan features. Their data will not be deleted, and you can
              re-activate them anytime by assigning a new plan.
            </DialogDescription>
          </DialogHeader>
          <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3 text-sm text-destructive flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>This action cannot be undone. The current subscription will be marked as cancelled.</span>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAction(null); setSelectedShop(null); }}>
              Keep Active
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (selectedShop) cancelSubscriptionMutation.mutate(selectedShop.shopId);
              }}
              disabled={cancelSubscriptionMutation.isPending}
            >
              <Ban className="h-4 w-4 mr-1" /> Yes, Cancel Subscription
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
