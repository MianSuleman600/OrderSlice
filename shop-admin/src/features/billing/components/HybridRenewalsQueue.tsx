'use client';

import { useDeferredValue, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiGet, extractApiError } from '@/lib/api';

const filters = {
  all: 'All follow-ups',
  trial_ending: 'Trial ending soon',
  payment_needed: 'Renewal needs payment',
  ordering_paused: 'Online ordering paused',
} as const;
type Filter = keyof typeof filters;

type RenewalRow = {
  shopId: string;
  shopName: string;
  status: 'trial' | 'active' | 'awaiting_payment' | 'stopped';
  dueAt: string;
  availableCreditPaisa: number;
  paymentNeededPaisa: number | null;
  trialEnding: boolean;
  paymentNeeded: boolean;
  orderingPaused: boolean;
  stopAt: string | null;
};

type RenewalsResponse = { rows: RenewalRow[]; page: number; totalPages: number; total: number };
const currency = new Intl.NumberFormat('en-PK', {
  style: 'currency', currency: 'PKR', minimumFractionDigits: 0, maximumFractionDigits: 2,
});
const date = new Intl.DateTimeFormat('en-PK', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi',
});
const money = (paisa: number) => currency.format(paisa / 100);
const dateLabel = { trial: 'Trial ends', active: 'Renews', awaiting_payment: 'Due since', stopped: 'Stopped' };

export default function HybridRenewalsQueue({ onOpenBilling }: { onOpenBilling: (shop: RenewalRow) => void }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const deferredSearch = useDeferredValue(search.trim());
  const query = useQuery({
    queryKey: ['hybrid-renewals', filter, deferredSearch, page],
    queryFn: () => apiGet<RenewalsResponse>('/subscriptions/hybrid-renewals', { filter, search: deferredSearch, page }),
    refetchInterval: 30_000,
  });
  const data = query.data;

  return (
    <section className="space-y-4" aria-labelledby="hybrid-renewals-heading">
      <div>
        <h2 id="hybrid-renewals-heading" className="text-xl font-semibold">Hybrid Renewals</h2>
        <p className="text-sm text-muted-foreground">Review trials and renewals due within seven days, overdue payments, and billing pauses.</p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="renewals-search">Shop name</Label>
          <Input id="renewals-search" type="search" maxLength={100} value={search}
            onChange={event => { setSearch(event.target.value); setPage(1); }} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="renewals-filter">Follow-up reason</Label>
          <select id="renewals-filter" value={filter} className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            onChange={event => { setFilter(event.target.value as Filter); setPage(1); }}>
            {Object.entries(filters).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>Refresh</Button>
      </div>
      {query.isPending && <p role="status" className="text-sm text-muted-foreground">Loading renewals…</p>}
      {query.isError && <p role="alert" className="text-sm text-destructive">{extractApiError(query.error)}</p>}
      {data && !query.isError && (data.rows.length === 0 ? (
        <p role="status" className="rounded-md border p-5 text-sm text-muted-foreground">No shops match this follow-up view.</p>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Shop</TableHead><TableHead>Follow-up</TableHead><TableHead>Billing date (PKT)</TableHead>
              <TableHead className="text-right">Available credit</TableHead><TableHead className="text-right">Payment needed</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {data.rows.map(row => (
                <TableRow key={row.shopId}>
                  <TableCell className="font-medium">{row.shopName}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {row.trialEnding && <Badge variant="outline">Trial ending soon</Badge>}
                      {row.paymentNeeded && <Badge variant="secondary">Renewal needs payment</Badge>}
                      {row.orderingPaused && <Badge variant="destructive">Online ordering paused</Badge>}
                    </div>
                    {row.stopAt && <p className="mt-1 text-xs text-muted-foreground">
                      {row.status === 'stopped' ? 'Renewal stopped' : 'Renewal scheduled to stop'}
                    </p>}
                  </TableCell>
                  <TableCell>
                    <span className="block text-xs text-muted-foreground">{dateLabel[row.status]}</span>
                    <time dateTime={row.dueAt}>{date.format(new Date(row.dueAt))}</time>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{money(row.availableCreditPaisa)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.paymentNeededPaisa === null ? '—' : money(row.paymentNeededPaisa)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" aria-label={`Open billing for ${row.shopName}`} onClick={() => onOpenBilling(row)}>
                      Open billing
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t p-3 text-sm">
            <span>{data.total} {data.total === 1 ? 'shop' : 'shops'} · Page {data.page} of {data.totalPages}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={data.page === 1} onClick={() => setPage(data.page - 1)}>Previous</Button>
              <Button variant="outline" size="sm" disabled={data.page === data.totalPages} onClick={() => setPage(data.page + 1)}>Next</Button>
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}
