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
import { ShoppingBag, ListOrdered, SearchX } from "lucide-react";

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
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-primary animate-pulse" />
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-primary">Live Transaction Stream</p>
          </div>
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
              <TableHead className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Mode</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Timestamp</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Total</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Payment</TableHead>
              <TableHead className="text-center text-[10px] font-black uppercase tracking-widest text-muted-foreground">Status</TableHead>
              <TableHead className="text-center text-[10px] font-black uppercase tracking-widest text-muted-foreground">Manage</TableHead>
              <TableHead className="text-center text-[10px] font-black uppercase tracking-widest text-muted-foreground">Slip</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={9} className="h-32 text-center text-sm text-muted-foreground">
                  Loading live orders...
                </TableCell>
              </TableRow>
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
                  <div className="flex flex-col items-center justify-center space-y-3 opacity-40">
                    <SearchX className="h-10 w-10 text-muted-foreground" />
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-foreground">No orders matched your criteria</p>
                      <p className="text-xs text-muted-foreground">Try adjusting your filters or search terms.</p>
                    </div>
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

