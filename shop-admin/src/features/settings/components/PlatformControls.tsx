'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { apiGet, apiPut, extractApiError } from '@/lib/api';

type Settings = { emailNotifications: boolean; autoApproveShops: boolean; commissionRate: number };
const queryKey = ['platform-settings'] as const;

export default function PlatformControls() {
  const client = useQueryClient();
  const query = useQuery({ queryKey, queryFn: () => apiGet<Settings>('/settings'), refetchInterval: 30_000 });
  const [patch, setPatch] = useState<Partial<Settings>>({});
  const [commission, setCommission] = useState<string>();
  const [saved, setSaved] = useState(false);
  const save = useMutation({
    mutationFn: (input: Partial<Settings>) => apiPut<Settings>('/settings', input),
    onSuccess: data => {
      client.setQueryData(queryKey, data);
      setPatch({});
      setCommission(undefined);
      setSaved(true);
    },
  });
  const current = query.data;

  return (
    <Card>
      <CardHeader><CardTitle>General settings</CardTitle></CardHeader>
      <CardContent>
        {query.isPending && <p role="status">Loading settings…</p>}
        {query.isError && <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">{extractApiError(query.error)}</p>
          <Button variant="outline" onClick={() => void query.refetch()}>Retry</Button>
        </div>}
        {current && <form className="space-y-4" onSubmit={event => {
          event.preventDefault();
          setSaved(false);
          save.mutate(commission === undefined ? patch : { ...patch, commissionRate: Number(commission) / 100 });
        }}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <Label htmlFor="operations-email">Email notifications</Label>
              <p className="text-sm text-muted-foreground">Email Platform and Operations admins about new leads and accepted invitations.</p>
            </div>
            <Switch id="operations-email" disabled={save.isPending} checked={patch.emailNotifications ?? current.emailNotifications}
              onCheckedChange={emailNotifications => { setSaved(false); setPatch(previous => ({ ...previous, emailNotifications })); }} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <Label htmlFor="auto-approve">Auto-approve shops</Label>
              <p className="text-sm text-muted-foreground">Activate shops when an invitation is accepted. When off, new shops wait for admin approval.</p>
            </div>
            <Switch id="auto-approve" disabled={save.isPending} checked={patch.autoApproveShops ?? current.autoApproveShops}
              onCheckedChange={autoApproveShops => { setSaved(false); setPatch(previous => ({ ...previous, autoApproveShops })); }} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="legacy-commission">Legacy checkout commission (%)</Label>
            <Input id="legacy-commission" className="max-w-40" type="number" min={0} max={100} step="0.01" required
              disabled={save.isPending} value={commission ?? Number((current.commissionRate * 100).toFixed(2))}
              onChange={event => { setSaved(false); setCommission(event.target.value); }} />
            <p className="text-sm text-muted-foreground">Applies to new online orders on legacy plans.</p>
          </div>
          {save.isError && <p role="alert" className="text-sm text-destructive">{extractApiError(save.error)}</p>}
          {saved && <p role="status" className="text-sm">Settings saved.</p>}
          <Button type="submit" disabled={save.isPending || (commission === undefined && !Object.keys(patch).length)}>Save settings</Button>
        </form>}
      </CardContent>
    </Card>
  );
}
