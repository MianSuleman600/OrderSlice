'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { Download, Loader2, Inbox, X } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import DateRangeSelector from '@/components/DateRangeSelector';
import { useAdminOrders } from '@/hooks/useOrders';
import { useCSVExport } from '@/hooks/useCSVExport';
import { formatCurrencyPKR } from '@/lib/formatters';

const STATUS_OPTIONS = ['all', 'new', 'preparing', 'out-for-delivery', 'delayed', 'completed', 'cancelled'];

export default function OrdersPage() {
  const [page, setPage] = useState(1);
  const [limit] = useState(50);
  const [status, setStatus] = useState('all');
  const [showStatusCards, setShowStatusCards] = useState(false);
  const [dateRange, setDateRange] = useState<{ dateFrom?: string; dateTo?: string }>({});
  const { data, isLoading, isError } = useAdminOrders({ page, limit, status, ...dateRange });
  const { exportCSV } = useCSVExport();

  type OrderRow = {
  id: string;
  shopName: string;
  customer: string;
  status: string;
  total: number;
  placedAt: string;
};

const orders: OrderRow[] = data?.orders ?? [];
  const pagination = data?.pagination;
  const statusCounts = data?.statusCounts ?? {};

  const handleStatusClick = (s: string) => {
    setStatus(s);
    setPage(1);
    setShowStatusCards(true);
  };

  const handleClearStatus = () => {
    setStatus('all');
    setShowStatusCards(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Orders</h1>
          <p className="text-muted-foreground">Monitor all platform orders</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => exportCSV('/reports/orders/download', `orders-export.csv`)}>
          <Download className="h-4 w-4 mr-1" /> Export CSV
        </Button>
      </div>

      {/* Date range filter */}
      <Card>
        <CardContent className="pt-6">
          <DateRangeSelector value={dateRange} onChange={(r) => { setDateRange(r); setPage(1); }} />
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

      {/* Status count cards - only when a status is selected */}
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
                    <TableHead>Order ID</TableHead>
                    <TableHead>Shop</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Placed At</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono text-xs">{order.id.slice(0, 8)}</TableCell>
                      <TableCell>{order.shopName}</TableCell>
                      <TableCell>{order.customer}</TableCell>
                      <TableCell><Badge variant={order.status === 'delayed' ? 'destructive' : order.status === 'completed' ? 'default' : 'secondary'}>{order.status}</Badge></TableCell>
                      <TableCell className="text-right font-mono">{formatCurrencyPKR(order.total)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{format(new Date(order.placedAt), 'PP pp')}</TableCell>
                    </TableRow>
                  ))}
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