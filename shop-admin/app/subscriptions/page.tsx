'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Loader2, Check, X, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { apiGet, apiPatch } from '@/lib/api';
import toast from 'react-hot-toast';

type ShopSubscription = {
  id: string;
  name: string;
  planTier: string;
  status: string;
  orderCount: number;
};

type SubscriptionListResponse = Array<ShopSubscription>;

export default function SubscriptionsPage() {
  const queryClient = useQueryClient();
  const [overrides, setOverrides] = useState<Record<string, Record<string, unknown>>>({});

  const { data: subscriptions, isLoading, isError } = useQuery<SubscriptionListResponse>({
    queryKey: ['subscriptions'],
    queryFn: () => apiGet<SubscriptionListResponse>('/subscriptions'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ shopId, data }: { shopId: string; data: Record<string, unknown> }) =>
      apiPatch(`/plans/${shopId}/limits`, data),
    onSuccess: () => {
      toast.success('Limits updated');
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const setOverride = (shopId: string, key: string, value: unknown) => {
    setOverrides((prev) => ({
      ...prev,
      [shopId]: { ...(prev[shopId] ?? {}), [key]: value },
    }));
  };

  const saveOverrides = (shopId: string) => {
    const data = overrides[shopId];
    if (!data) return;
    updateMutation.mutate({ shopId, data });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Subscriptions</h1>
        <p className="text-muted-foreground">Manage platform subscription plans and shop billing.</p>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : isError ? (
        <Card>
          <CardContent className="py-12 text-center text-destructive">Failed to load subscriptions</CardContent>
        </Card>
      ) : !subscriptions?.length ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">No subscriptions found</CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {subscriptions.map((sub) => {
            const shopOverrides = overrides[sub.id] ?? {};
            const hasOverrides = Object.keys(shopOverrides).length > 0;

            return (
              <Card key={sub.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">{sub.name}</CardTitle>
                      <p className="text-xs text-muted-foreground font-mono">{sub.id.slice(0, 8)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="default">{sub.planTier}</Badge>
                      <Badge variant={sub.status === 'active' ? 'default' : 'secondary'}>{sub.status}</Badge>
                      <span className="text-xs text-muted-foreground">{sub.orderCount} orders</span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-4">
                    {['maxBanners', 'maxMenuItems', 'maxCategories', 'maxOrdersPerDay', 'maxTeamMembers'].map((key) => (
                      <div key={key} className="flex flex-col gap-1">
                        <label className="text-xs text-muted-foreground">{key.replace(/([A-Z])/g, ' $1')}</label>
                        <Input
                          className="w-24 h-8 text-sm"
                          placeholder="default"
                          type="number"
                          value={(shopOverrides[key] as string) ?? ''}
                          onChange={(e) => setOverride(sub.id, key, e.target.value ? Number(e.target.value) : undefined)}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-end gap-2 mt-4">
                    {hasOverrides && (
                      <Button size="sm" onClick={() => saveOverrides(sub.id)} disabled={updateMutation.isPending}>
                        <Save className="h-3.5 w-3.5 mr-1" />
                        Save
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
