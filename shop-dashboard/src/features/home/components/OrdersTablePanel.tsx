'use client';

import { useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { OrderRow } from "./OrderRow";
import { Order, OrderStatus } from "@/src/features/orders/schemas/orderSchemas";
import { ShoppingBag, ListOrdered, SearchX, Inbox } from "lucide-react";
import { cn } from '@/lib/utils';

// Fixed skeleton widths — avoids SSR/client hydration mismatch caused by Math.random()
const SKELETON_WIDTHS = [
  ['52px','64px','44px','56px','72px','48px','60px','68px','50px'],
  ['48px','58px','52px','44px','64px','72px','56px','48px','60px'],
  ['60px','48px','68px','52px','44px','56px','72px','64px','48px'],
  ['44px','72px','56px','68px','60px','48px','52px','44px','64px'],
  ['68px','52px','48px','60px','56px','64px','44px','72px','56px'],
];

interface OrdersTablePanelProps {
  orders: Order[];
  title?: string;
  variant?: 'dashboard' | 'full';
  isLoading?: boolean;
  onStatusChange?: (id: string, newStatus: OrderStatus) => void;
  isUpdatingOrder?: boolean;
  currentUpdatingOrder?: string;
}

export default function OrdersTablePanel({
  orders,
  title = "Orders",
  variant = "full",
  isLoading = false,
  onStatusChange = () => {},
  isUpdatingOrder = false,
  currentUpdatingOrder,
}: OrdersTablePanelProps) {
  const searchParams = useSearchParams();
  const router = useRouter();

  const query = searchParams.get('query')?.toLowerCase() || "";
  const statusFilter = useMemo(() => searchParams.get('status')?.split(',').filter(Boolean) || [], [searchParams]);
  const typeFilter = useMemo(() => searchParams.get('type')?.split(',').filter(Boolean) || [], [searchParams]);

  const hasActiveFilters = query || statusFilter.length > 0 || typeFilter.length > 0;

  const filteredOrders = useMemo(() => {
    return orders
      .filter((o) => {
        const matchesSearch = !query ||
          o.id.toLowerCase().includes(query) ||
          o.customerName.toLowerCase().includes(query);

        const matchesStatus = statusFilter.length === 0 || statusFilter.includes(o.status);
        const matchesType = typeFilter.length === 0 || typeFilter.includes(o.orderType);

        return matchesSearch && matchesStatus && matchesType;
      })
      .sort((a, b) => {
        const dateA = new Date(a.createdAt ?? `${a.date} ${a.time || '00:00'}`).getTime();
        const dateB = new Date(b.createdAt ?? `${b.date} ${b.time || '00:00'}`).getTime();
        return dateB - dateA;
      });
  }, [orders, query, statusFilter, typeFilter]);

  return (
    <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden animate-in fade-in duration-500">
      <div className="border-b border-border p-5 sm:p-6 bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-xl sm:text-2xl font-black text-foreground uppercase tracking-tight">
            {variant === 'dashboard' ? <ShoppingBag className="text-primary h-5 w-5" /> : <ListOrdered className="text-primary h-5 w-5" />}
            {title}
            <span className="text-muted-foreground/50 tabular-nums ml-2 text-sm font-bold">
              [{filteredOrders.length}]
            </span>
          </h2>
        </div>

        {variant === 'dashboard' && (
          <button
            onClick={() => router.push('/dashboard/orders')}
            className="text-[11px] font-black uppercase tracking-widest text-primary hover:underline underline-offset-4"
          >
            View Full Registry {'->'}
          </button>
        )}
      </div>

      <div className="overflow-x-auto scrollbar-hide">
        <Table>
          <TableHeader className="bg-muted/30">
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="w-[140px] px-6 py-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Order ID</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Customer</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest text-muted-foreground hidden sm:table-cell">Mode</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Time</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Total</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest text-muted-foreground hidden md:table-cell">Payment</TableHead>
              <TableHead className="text-center text-[10px] font-black uppercase tracking-widest text-muted-foreground">Status</TableHead>
              <TableHead className="text-center text-[10px] font-black uppercase tracking-widest text-muted-foreground">Manage</TableHead>
              <TableHead className="text-center text-[10px] font-black uppercase tracking-widest text-muted-foreground hidden sm:table-cell">Slip</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i} className="hover:bg-transparent">
                  {Array.from({ length: variant === 'full' ? 9 : 8 }).map((_, j) => (
                    <TableCell key={j} className={cn(j === 0 && 'px-6', j === 2 && 'hidden sm:table-cell', j === 5 && 'hidden md:table-cell', j === 8 && 'hidden sm:table-cell')}>
                      <div className="h-5 bg-muted rounded animate-pulse" style={{ width: SKELETON_WIDTHS[i % SKELETON_WIDTHS.length][j % SKELETON_WIDTHS[0].length] }} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : filteredOrders.length > 0 ? (
              filteredOrders.map((order) => (
                <OrderRow
                  key={order.id}
                  order={order}
                  onStatusChange={onStatusChange}
                  onViewDetails={(id) => router.push(`/dashboard/orders/${id}`)}
                  isUpdating={isUpdatingOrder && currentUpdatingOrder === order.id}
                />
              ))
            ) : (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={9} className="h-48 text-center">
                  <div className="flex flex-col items-center justify-center space-y-3">
                    {hasActiveFilters ? (
                      <>
                        <SearchX className="h-10 w-10 text-muted-foreground opacity-40" />
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-foreground">No orders match your filters</p>
                          <p className="text-xs text-muted-foreground">Try adjusting your search or filter selection.</p>
                        </div>
                      </>
                    ) : (
                      <>
                        <Inbox className="h-10 w-10 text-muted-foreground opacity-40" />
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-foreground">No orders yet</p>
                          <p className="text-xs text-muted-foreground">Orders will appear here once customers start placing them.</p>
                        </div>
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
