'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import PageHeader from '@/components/admin/PageHeader';
import { Button } from '@/components/ui/button';
import { useAcknowledgeAdminAlert, useResolveAdminAlert } from '@/hooks/useAdminAlerts';
import { apiGet, extractApiError } from '@/lib/api';
import type { OverviewAlert } from '@/types/api';

export default function AlertsPage() {
  const [state, setState] = useState('active');
  const alerts = useQuery({
    queryKey: ['admin-alerts', state],
    queryFn: () => apiGet<OverviewAlert[]>('/alerts', { state, limit: 50 }),
  });
  const acknowledge = useAcknowledgeAdminAlert();
  const resolve = useResolveAdminAlert();
  const updating = acknowledge.isPending || resolve.isPending;

  return (
    <section className="space-y-5">
      <PageHeader title="Operations Alerts" description="Review stuck orders, low stock, and paused order intake." />
      <label className="flex items-center gap-3 text-sm">
        Status
        <select className="rounded-md border bg-background px-3 py-2" value={state} onChange={event => setState(event.target.value)}>
          <option value="active">Active</option>
          <option value="open">Open</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="resolved">Resolved</option>
        </select>
      </label>
      {alerts.isPending && <p role="status">Loading alerts…</p>}
      {alerts.isError && <p role="alert">{extractApiError(alerts.error)} <Button variant="link" onClick={() => void alerts.refetch()}>Try again</Button></p>}
      {alerts.data?.length === 0 && <p className="text-sm text-muted-foreground">No alerts in this view.</p>}
      {!!alerts.data?.length && <ul className="divide-y rounded-xl border bg-card px-4">
        {alerts.data.map(alert => (
          <li key={alert.id} className="space-y-2 py-4">
            <p className="font-semibold">{alert.title}</p>
            <p className="text-sm text-muted-foreground">{alert.shopName} · <span className="capitalize">{alert.severity} priority · {alert.status}</span></p>
            <p className="break-words text-sm">{alert.message}</p>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline"><Link href={alert.href}>View details</Link></Button>
              {alert.status === 'open' && <Button size="sm" variant="outline" disabled={updating} onClick={() => acknowledge.mutate({ alertId: alert.id })}>Acknowledge</Button>}
              {alert.status !== 'resolved' && <Button size="sm" disabled={updating} onClick={() => resolve.mutate({ alertId: alert.id })}>Resolve</Button>}
            </div>
          </li>
        ))}
      </ul>}
    </section>
  );
}
