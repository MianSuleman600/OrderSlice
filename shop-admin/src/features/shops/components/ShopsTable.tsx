'use client';

import { format } from 'date-fns';
import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { CheckCircle, AlertTriangle, PlayCircle, Trash2, ArrowUpDown, ArrowUp, ArrowDown, Download, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { LoadingState } from '@/components/ui/loading';
import EmptyState from '@/components/ui/empty-state';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useShops, useUpdateShopOrderIntake, useUpdateShopStatus } from '@/hooks/useShops';
import { useBulkShopAction } from '@/hooks/useBulkShopAction';
import { useCSVExport } from '@/hooks/useCSVExport';
import type { Shop } from '@/types/shops';

type SortableColumn = 'name' | 'status' | 'createdAt' | 'owner.fullName';


export default function ShopsTable() {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SortableColumn>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkConfirm, setBulkConfirm] = useState<string | null>(null);

  const selectAllRef = useRef<HTMLInputElement>(null);

  // Clear selection whenever the visible result set changes, so a bulk action
  // can never hit shops the admin can no longer see (stale-selection guard).
  useEffect(() => {
    setSelectedIds(new Set());
  }, [page, limit, statusFilter, sortBy, sortOrder]);

  const { data, isLoading, isError, error } = useShops({
    page,
    limit,
    status: statusFilter !== 'all' ? statusFilter : undefined,
    sortBy,
    sortOrder,
  });

  const updateStatusMutation = useUpdateShopStatus();
  const updateOrderIntakeMutation = useUpdateShopOrderIntake();
  const bulkActionMutation = useBulkShopAction();
  const { exportCSV } = useCSVExport();

  const shops = useMemo(() => data?.shops ?? [], [data?.shops]);
  const pagination = data?.pagination;

  const toggleSort = useCallback((column: SortableColumn) => {
    if (sortBy === column) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortOrder('asc');
    }
    setPage(1);
  }, [sortBy]);

  const getSortIcon = (column: SortableColumn) => {
    if (sortBy !== column) return <ArrowUpDown className="ml-1 h-3 w-3 inline opacity-40" />;
    return sortOrder === 'asc'
      ? <ArrowUp className="ml-1 h-3 w-3 inline" />
      : <ArrowDown className="ml-1 h-3 w-3 inline" />;
  };

  const getAriaSort = (column: SortableColumn): 'ascending' | 'descending' | 'none' => {
    if (sortBy !== column) return 'none';
    return sortOrder === 'asc' ? 'ascending' : 'descending';
  };

  const handleSortKeyDown = (e: React.KeyboardEvent, column: SortableColumn) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleSort(column);
    }
  };

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = selectedIds.size > 0 && selectedIds.size < shops.length;
    }
  }, [selectedIds.size, shops.length]);

  const toggleSelectAll = useCallback(() => {
    if (selectedIds.size === shops.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(shops.map((s) => s.id)));
    }
  }, [shops, selectedIds.size]);

  const clearSelection = useCallback(() => setSelectedIds(new Set()), []);

  const handleBulkAction = useCallback((action: string) => {
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    bulkActionMutation.mutate(
      { shopIds: ids, action },
      { onSuccess: () => clearSelection() },
    );
  }, [selectedIds, bulkActionMutation, clearSelection]);

  const handleExport = useCallback(() => {
    exportCSV(
      '/shops/export',
      `shops-${format(new Date(), 'yyyy-MM-dd')}.csv`,
      {
        status: statusFilter !== 'all' ? statusFilter : undefined,
        sortBy,
        sortOrder,
      },
    );
  }, [exportCSV, statusFilter, sortBy, sortOrder]);

  const handleStatusFilterChange = useCallback((value: string) => {
    setStatusFilter(value);
    setPage(1);
  }, []);

  const getStatusBadge = (status: Shop['status']) => {
    const variants = {
      pending: 'secondary',
      active: 'default',
      suspended: 'destructive',
      closed: 'outline',
    } as const;
    return <Badge variant={variants[status]}>{status}</Badge>;
  };

  const getOrderIntakeBadge = (shop: Shop) => {
    if (shop.isAcceptingOrders) {
      return <Badge variant="outline" className="border-emerald-500/20 bg-emerald-500/10 text-emerald-700">Accepting orders</Badge>;
    }
    return <Badge variant="outline" className="border-amber-500/20 bg-amber-500/10 text-amber-700">Orders paused</Badge>;
  };

  if (isLoading) {
    return <LoadingState label="Loading shops..." />;
  }

  if (isError) {
    return (
      <Card>
        <CardContent className="pt-6">
          <EmptyState
            icon={AlertTriangle}
            title="Failed to load shops"
            description={error instanceof Error ? error.message : 'An unexpected error occurred'}
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>All Shops</CardTitle>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4 mr-1" />
            Export CSV
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => handleStatusFilterChange(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="closed">Closed</option>
          </select>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={shops.length > 0 && selectedIds.size === shops.length}
                  onChange={toggleSelectAll}
                  className="h-4 w-4 rounded border-input"
                />
              </TableHead>
              <TableHead
                role="button"
                tabIndex={0}
                aria-sort={getAriaSort('name')}
                className="cursor-pointer select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                onClick={() => toggleSort('name')}
                onKeyDown={(e) => handleSortKeyDown(e, 'name')}
              >
                Shop Name {getSortIcon('name')}
              </TableHead>
              <TableHead
                role="button"
                tabIndex={0}
                aria-sort={getAriaSort('owner.fullName')}
                className="cursor-pointer select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                onClick={() => toggleSort('owner.fullName')}
                onKeyDown={(e) => handleSortKeyDown(e, 'owner.fullName')}
              >
                Owner {getSortIcon('owner.fullName')}
              </TableHead>
              <TableHead>Email</TableHead>
              <TableHead
                role="button"
                tabIndex={0}
                aria-sort={getAriaSort('status')}
                className="cursor-pointer select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                onClick={() => toggleSort('status')}
                onKeyDown={(e) => handleSortKeyDown(e, 'status')}
              >
                Status {getSortIcon('status')}
              </TableHead>
              <TableHead>Orders</TableHead>
              <TableHead
                role="button"
                tabIndex={0}
                aria-sort={getAriaSort('createdAt')}
                className="cursor-pointer select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                onClick={() => toggleSort('createdAt')}
                onKeyDown={(e) => handleSortKeyDown(e, 'createdAt')}
              >
                Created At {getSortIcon('createdAt')}
              </TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shops.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10">
                  <EmptyState
                    title="No shops found"
                    description={statusFilter !== 'all' ? 'Try adjusting your filters.' : 'No shops have been created yet.'}
                  />
                </TableCell>
              </TableRow>
            ) : (
              shops.map((shop: Shop) => (
                <TableRow key={shop.id}>
                  <TableCell>
                    <input
                      type="checkbox"
                      checked={selectedIds.has(shop.id)}
                      onChange={() => toggleSelect(shop.id)}
                      className="h-4 w-4 rounded border-input"
                    />
                  </TableCell>
                  <TableCell>
                    <Link href={`/shops/${shop.id}`} className="font-medium text-primary hover:underline">
                      {shop.name}
                    </Link>
                  </TableCell>
                  <TableCell>{shop.owner.fullName}</TableCell>
                  <TableCell className="text-muted-foreground">{shop.owner.email}</TableCell>
                  <TableCell>{getStatusBadge(shop.status)}</TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      {getOrderIntakeBadge(shop)}
                      {!shop.isAcceptingOrders && shop.ordersPausedAt && (
                        <p className="text-xs text-muted-foreground">
                          Paused {format(new Date(shop.ordersPausedAt), 'PP p')}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>{format(new Date(shop.createdAt), 'PP')}</TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      {shop.status === 'pending' && (
                        <Button
                          size="sm"
                          onClick={() => updateStatusMutation.mutate({ shopId: shop.id, status: 'active' })}
                          disabled={updateStatusMutation.isPending}
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Activate
                        </Button>
                      )}
                      {shop.status === 'active' && (
                        <>
                          {!shop.isAcceptingOrders && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button size="sm" variant="outline">
                                  <PlayCircle className="h-4 w-4 mr-1" />
                                  Reopen Orders
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Reopen Online Orders</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This overrides the shop&apos;s paused order state and makes online ordering live again.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() =>
                                      updateOrderIntakeMutation.mutate(
                                        { shopId: shop.id, isAcceptingOrders: true },
                                        {
                                          onSuccess: () => toast.success('Online orders reopened'),
                                        },
                                      )
                                    }
                                  >
                                    Reopen
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                          {shop.isAcceptingOrders && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                updateOrderIntakeMutation.mutate(
                                  { shopId: shop.id, isAcceptingOrders: false },
                                  {
                                    onSuccess: () => toast.success('Online orders paused'),
                                  },
                                )
                              }
                            >
                              Pause Orders
                            </Button>
                          )}
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button size="sm" variant="outline">
                                <AlertTriangle className="h-4 w-4 mr-1" />
                                Suspend
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Suspend Shop</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Are you sure you want to suspend this shop? The owner will be notified.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => updateStatusMutation.mutate({ shopId: shop.id, status: 'suspended' }, {
                                    onSuccess: () => toast.success('Shop suspended'),
                                  })}
                                >
                                  Suspend
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button size="sm" variant="destructive">
                                <Trash2 className="h-4 w-4 mr-1" />
                                Close
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Close Shop</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This will permanently close the shop. This action cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => updateStatusMutation.mutate({ shopId: shop.id, status: 'closed' })}
                                >
                                  Close
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </>
                      )}
                      {shop.status === 'suspended' && (
                        <Button
                          size="sm"
                          onClick={() => updateStatusMutation.mutate({ shopId: shop.id, status: 'active' })}
                          disabled={updateStatusMutation.isPending}
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Reactivate
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between pt-2">
            <p className="text-sm text-muted-foreground">
              Showing {(pagination.page - 1) * pagination.limit + 1}
              &ndash;
              {Math.min(pagination.page * pagination.limit, pagination.total)}
              {' '}of{' '}
              {pagination.total} shops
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
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === pagination.totalPages || Math.abs(p - pagination.page) <= 2)
                  .map((p, idx, arr) => (
                    <span key={p} className="flex items-center gap-1">
                      {idx > 0 && arr[idx - 1] !== p - 1 && <span className="px-1 text-muted-foreground">...</span>}
                      <Button
                        variant={pagination.page === p ? 'default' : 'outline'}
                        size="sm"
                        className="min-w-[32px]"
                        onClick={() => setPage(p)}
                      >
                        {p}
                      </Button>
                    </span>
                  ))}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {selectedIds.size > 0 && (
          <div className="sticky bottom-4 z-10 flex items-center justify-between rounded-lg border bg-background p-3 shadow-lg">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">{selectedIds.size} selected</span>
              <Button variant="ghost" size="sm" onClick={clearSelection}>
                <X className="h-4 w-4 mr-1" />
                Clear
              </Button>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="default"
                onClick={() => handleBulkAction('activate')}
                disabled={bulkActionMutation.isPending}
              >
                <CheckCircle className="h-4 w-4 mr-1" />
                Activate
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleBulkAction('reopen_orders')}
                disabled={bulkActionMutation.isPending}
              >
                <PlayCircle className="h-4 w-4 mr-1" />
                Reopen Orders
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleBulkAction('pause_orders')}
                disabled={bulkActionMutation.isPending}
              >
                Pause Orders
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setBulkConfirm('suspend')}
                disabled={bulkActionMutation.isPending}
              >
                <AlertTriangle className="h-4 w-4 mr-1" />
                Suspend
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => setBulkConfirm('close')}
                disabled={bulkActionMutation.isPending}
              >
                <Trash2 className="h-4 w-4 mr-1" />
                Close
              </Button>
            </div>
          </div>
        )}

        {/* Confirmation for irreversible bulk actions */}
        <AlertDialog open={bulkConfirm !== null} onOpenChange={(o) => !o && setBulkConfirm(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {bulkConfirm === 'close' ? 'Close' : 'Suspend'} {selectedIds.size} shop{selectedIds.size === 1 ? '' : 's'}?
              </AlertDialogTitle>
              <AlertDialogDescription>
                {bulkConfirm === 'close'
                  ? 'This will permanently close the selected shops. This action cannot be undone.'
                  : 'This will suspend the selected shops and block their online orders until reopened.'}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (bulkConfirm) handleBulkAction(bulkConfirm);
                  setBulkConfirm(null);
                }}
              >
                {bulkConfirm === 'close' ? 'Close shops' : 'Suspend shops'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}