'use client';

import { useState, type FormEvent } from 'react';
import { format } from 'date-fns';
import { PhoneOff, Search, Undo2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { LoadingState } from '@/components/ui/loading';
import EmptyState from '@/components/ui/empty-state';
import { useBlockedPhones, useBlockPhone, useUnblockPhone } from '@/hooks/useBlockedPhones';

const LOCAL_MOBILE = /^03\d{9}$/;

/** Accept 03XXXXXXXXX, +923XXXXXXXXX or 923XXXXXXXXX and return 03XXXXXXXXX. */
function toLocalMobile(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('92')) return `0${digits.slice(2)}`;
  if (digits.length === 10 && digits.startsWith('3')) return `0${digits}`;
  return digits;
}

export default function BlockedPhones() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  const [phone, setPhone] = useState('');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');

  const { data, isLoading, isError, error } = useBlockedPhones({
    page,
    limit: 50,
    search: search || undefined,
  });
  const blockPhone = useBlockPhone();
  const unblockPhone = useUnblockPhone();

  const blockedPhones = data?.blockedPhones ?? [];
  const pagination = data?.pagination;

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function submitPhone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (blockPhone.isPending) return;

    const local = toLocalMobile(phone);
    if (!LOCAL_MOBILE.test(local)) {
      setFormError('Enter a mobile number in 03XXXXXXXXX format.');
      return;
    }

    setFormError('');
    blockPhone.mutate(
      { phone: local, reason: reason.trim() || undefined },
      {
        onSuccess: () => {
          setPhone('');
          setReason('');
        },
      },
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Block a phone number</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submitPhone} className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto] sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="block-phone">Mobile number</Label>
              <Input
                id="block-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="off"
                placeholder="03XXXXXXXXX"
                maxLength={14}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                aria-invalid={Boolean(formError)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="block-reason">Reason (optional)</Label>
              <Input
                id="block-reason"
                placeholder="Fake orders, COD abuse…"
                maxLength={300}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </div>
            <Button type="submit" disabled={blockPhone.isPending || !phone.trim()}>
              <PhoneOff className="mr-2 h-4 w-4" />
              {blockPhone.isPending ? 'Blocking…' : 'Block number'}
            </Button>
          </form>
          {formError && (
            <p role="alert" className="mt-3 text-sm font-medium text-destructive">
              {formError}
            </p>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Blocked numbers cannot start guest checkout or place orders. Existing accounts keep
            access to their order history.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Blocked numbers</CardTitle>
          <form onSubmit={submitSearch} className="flex w-full gap-2 sm:w-auto">
            <Input
              placeholder="Search phone or reason"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              className="sm:w-64"
            />
            <Button type="submit" variant="outline">
              <Search className="mr-2 h-4 w-4" />
              Search
            </Button>
          </form>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <LoadingState label="Loading blocked numbers…" />
          ) : isError ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error instanceof Error ? error.message : 'Could not load blocked numbers.'}
            </p>
          ) : blockedPhones.length === 0 ? (
            <EmptyState
              icon={PhoneOff}
              title="No blocked numbers"
              description={
                search
                  ? 'No blocked numbers match this search.'
                  : 'Numbers you block will appear here.'
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Number</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Blocked</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {blockedPhones.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="font-mono font-medium">{entry.phone}</TableCell>
                    <TableCell className="max-w-[26rem] truncate" title={entry.reason ?? undefined}>
                      {entry.reason || <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {format(new Date(entry.createdAt), 'dd MMM yyyy, HH:mm')}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={unblockPhone.isPending}
                        onClick={() => unblockPhone.mutate(entry.id)}
                      >
                        <Undo2 className="mr-2 h-4 w-4" />
                        Unblock
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {pagination && pagination.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
              <span>
                Page {pagination.page} of {pagination.totalPages} · {pagination.total} blocked
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
