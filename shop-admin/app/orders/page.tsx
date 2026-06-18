'use client';

import { useState, useCallback } from 'react';
import { format } from 'date-fns';
import { Download, Loader2, Inbox, X, CheckSquare } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import DateRangeSelector from '@/components/DateRangeSelector';
import { useAdminOrders } from '@/hooks/useOrders';
import { useCSVExport } from '@/hooks/useCSVExport';
import { formatCurrencyPKR } from '@/lib/formatters';

const STATUS_OPTIONS = ['all', 'new', 'preparing', 'out-for-delivery', 'delayed', 'completed', 'cancelled'];

type OrderRow = {
  id: string;
  shopName: string;
  customer: string;
  status: string;
  total: number;
  placedAt: string;
};

function buildCSV(orders: OrderRow[]): string {
  const headers = ['Order ID', 'Shop', 'Customer', 'Status', 'Total (PKR)', 'Placed At'];
  const rows = orders.map((o) => [
    o.id,
    `"${o.shopName.replace(/"/g, '""')}"`,
    `"${o.customer.replace(/"/g, '""')}"`,
    o.status,
    o.total.toFixed(2),
    format(new Date(o.placedAt), 'yyyy-MM-dd HH:mm:ss'),
  ]);
  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

function downloadCSV(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function OrdersPage() {
  const [page, setPage] = useState(1);
  const [limit] = useState(50);
  const [status, setStatus] = useState('all');
  const [showStatusCards, setShowStatusCards] = useState(false);
  const [dateRange, setDateRange] = useState<{ dateFrom?: string; dateTo?: string }>({});
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const { data, isLoading, isError } = useAdminOrders({ page, limit, status, ...dateRange });
  const { exportCSV } = useCSVExport();

  const orders: OrderRow[] = data?.orders ?? [];
  const pagination = data?.pagination;
  const statusCounts = data?.statusCounts ?? {};

  const handleStatusClick = (s: string) => {
    setStatus(s);
    setPage(1);
    setSelectedIds(new Set());
    setShowStatusCards(true);
  };

  const handleClearStatus = () => {
    setStatus('all');
    setShowStatusCards(false);
    setSelectedIds(new Set());
  };

  const toggleRow = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const allSelected = orders.length > 0 && orders.every((o) => selectedIds.has(o.id));
  const someSelected = orders.some((o) => selectedIds.has(o.id));

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(orders.map((o) => o.id)));
    }
  };

  const handleExportSelected = () => {
    const selected = orders.filter((o) => selectedIds.has(o.id));
    if (selected.length === 0) return;
    const csv = buildCSV(selected);
    downloadCSV(csv, `orders-selected-${Date.now()}.csv`);
  };

  const selectedCount = selectedIds.size;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Orders</h1>
          <p className="text-muted-foreground">Monitor all platform orders</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => exportCSV('/reports/orders/download', `orders-export.csv`)}>
          <Download className="h-4 w-4 mr-1" /> Export All CSV
        </Button>
      </div>

      {/* Date range filter */}
      <Card>
        <CardContent className="pt-6">
          <DateRangeSelector value={dateRange} onChange={(r) => { setDateRange(r); setPage(1); setSelectedIds(new Set()); }} />
        </CardContent>
      </Card>

      {/* Status filter chips */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground mr-1">Filter:</span>
        {STATUS_OPTIONS.map((s) => (
          <Button
            key={s}
            variant={status === s ? 'default' : 'outline'}
            size="sm"
            onClick={() => handleStatusClick(s)}
          >
            {s.replace('_', ' ').replace('-', ' ')}
          </Button>
        ))}
        {showStatusCards && (
          <Button variant="ghost" size="sm" onClick={handleClearStatus}>
            <X className="h-3 w-3 mr-1" /> Clear
          </Button>
        )}
      </div>

      {/* Status count cards */}
      {showStatusCards && (
        <div className="grid grid-cols-4 md:grid-cols-7 gap-2">
          {STATUS_OPTIONS.map((s) => (
            <div
              key={s}
              className={`rounded-lg border p-3 text-center transition-colors ${status === s ? 'bg-primary/10 border-primary' : ''}`}
            >
              <p className="text-lg font-bold">{status === s ? (statusCounts[s as keyof typeof statusCounts] ?? 0) : '-'}</p>
              <p className="text-[9px] font-black uppercase tracking-wider text-muted-foreground">{s.replace('-', ' ')}</p>
            </div>
          ))}
        </div>
      )}

      {/* Bulk action bar */}
      {someSelected && (
        <div className="flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3">
          <CheckSquare className="h-4 w-4 text-primary shrink-0" />
          <span className="text-sm font-semibold text-foreground flex-1">
            {selectedCount} order{selectedCount !== 1 ? 's' : ''} selected
          </span>
          <Button size="sm" variant="outline" onClick={handleExportSelected}>
            <Download className="h-4 w-4 mr-1" /> Export Selected
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>
            <X className="h-3 w-3 mr-1" /> Deselect all
          </Button>
        </div>
      )}

      {/* Orders Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-20"><Loader2 className="h-5 w-5 animate-spin" /></div>
          ) : isError ? (
            <div className="text-center py-20 text-destructive">Failed to load orders</div>
          ) : orders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20">
              <Inbox className="h-12 w-12 text-muted-foreground/40 mb-4" />
              <p className="text-lg font-medium text-muted-foreground">No orders found</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox
                        checked={allSelected}
                        onCheckedChange={toggleAll}
                        aria-label="Select all orders"
                      />
                    </TableHead>
                    <TableHead>Order ID</TableHead>
                    <TableHead>Shop</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Placed At</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order) => {
                    const isSelected = selectedIds.has(order.id);
                    return (
                      <TableRow
                        key={order.id}
                        className={isSelected ? 'bg-primary/5' : undefined}
                        onClick={() => toggleRow(order.id)}
                        style={{ cursor: 'pointer' }}
                      >
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleRow(order.id)}
                            aria-label={`Select order ${order.id}`}
                          />
                        </TableCell>
                        <TableCell className="font-mono text-xs">{order.id.slice(0, 8)}</TableCell>
                        <TableCell>{order.shopName}</TableCell>
                        <TableCell>{order.customer}</TableCell>
                        <TableCell>
                          <Badge variant={order.status === 'delayed' ? 'destructive' : order.status === 'completed' ? 'default' : 'secondary'}>
                            {order.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono">{formatCurrencyPKR(order.total)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{format(new Date(order.placedAt), 'PP pp')}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              {pagination && pagination.totalPages > 1 && (
                <div className="flex items-center justify-between p-4 border-t">
                  <p className="text-sm text-muted-foreground">Page {pagination.page} of {pagination.totalPages}</p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                    <Button variant="outline" size="sm" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
