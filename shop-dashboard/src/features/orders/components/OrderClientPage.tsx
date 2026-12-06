'use client';

import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'react-hot-toast';
import {
  ChevronLeft,
  Copy,
  MoreVertical,
  Printer,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { OrderDetails } from './OrderDetails';
import { OrderFeedbackPanel } from './OrderFeedbackPanel';
import { useShop } from '../../auth/hooks/useShop';
import { PrintReceipt } from '@/src/components/PrintReceipt';
import { cn } from '@/lib/utils';
import { SuspenseFallback } from '@/components/ui/loading';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useOrder } from '../hooks/useOrders';
import { ordersService } from '../services/ordersService';

export function OrderClientPage({ orderId }: { orderId: string }) {
  const { shop } = useShop();
  const { data: order, isLoading, error, refetch } = useOrder(orderId);
  const [markingNoShow, setMarkingNoShow] = useState(false);

  const shopForReceipt = shop
    ? {
        name: shop.name || '',
        address: 'Main Street, City',
        phone: shop.email || '',
        footerNote: shop.footerNote || 'Thank you for your order!',
      }
    : null;

  const handlePrint = () => {
    if (!shopForReceipt) {
      toast.error('Shop information is still loading...');
      return;
    }
    window.print();
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl p-4 md:p-8">
        <SuspenseFallback
          minHeightClassName="h-[60vh]"
          className="rounded-[2rem] border border-border bg-card/40"
        />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-8">
        <Link href="/dashboard/orders" className="inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline">
          <ChevronLeft className="h-4 w-4" /> Back to orders
        </Link>
        <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-6 text-sm text-destructive">
          {error instanceof Error ? error.message : 'Failed to load order details.'}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl animate-in space-y-4 fade-in slide-in-from-bottom-2 p-4 duration-500 sm:space-y-6 md:p-8">
      <div className="flex flex-col gap-4 border-b border-border/50 pb-6 print:hidden">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="icon" asChild className="h-9 w-9 shrink-0 rounded-xl border-border/60 bg-background hover:bg-muted">
              <Link href="/dashboard/orders"><ChevronLeft className="h-5 w-5" /></Link>
            </Button>
            <div className="flex flex-col sm:flex-row sm:items-center sm:gap-3">
              <h1 className="text-xl font-black uppercase tracking-tight md:text-2xl">Order Details</h1>
              <div
                className="flex w-fit cursor-pointer items-center gap-1.5 rounded-md border border-border/40 bg-muted/60 px-2 py-0.5 text-xs font-mono text-muted-foreground transition-colors hover:bg-muted"
                onClick={() => {
                  navigator.clipboard.writeText(order.id);
                  toast.success('ID Copied');
                }}
              >
                #{order.id.slice(-8).toUpperCase()}
                <Copy className="h-3 w-3" />
              </div>
            </div>
          </div>

          <div className="flex lg:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className="rounded-xl border-border/60">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 font-bold">
                <DropdownMenuItem onClick={handlePrint} className="gap-2">
                  <Printer className="h-4 w-4" /> Print Invoice
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="hidden items-center justify-between gap-3 rounded-2xl border border-primary/15 bg-primary/5 px-4 py-3 lg:flex">
          <p className="text-xs font-medium text-primary/90">
            Inventory is handled automatically by the backend when this order moves through its status flow. The manager only needs to move the order forward.
          </p>
          <Button onClick={handlePrint} variant="outline" className="gap-2 border-border/60 font-black uppercase text-[11px] tracking-widest shadow-sm">
            <Printer className="h-4 w-4" /> Print Invoice
          </Button>
        </div>
      </div>

      <div className="print:hidden">
        {order.status === 'dispatched' && order.orderType === 'delivery' && order.paymentType === 'cash' && order.customerPhone && (
          <Button variant="outline" className="mb-3" disabled={markingNoShow} onClick={async () => {
            if (!window.confirm('Mark this delivery as a customer no-show and cancel the order?')) return;
            setMarkingNoShow(true);
            try {
              await ordersService.updateOrderStatus(order.id, 'cancelled', true);
              toast.success('Order marked as a no-show.');
              await refetch();
            } catch (err) {
              toast.error(err instanceof Error ? err.message : 'Could not mark the no-show.');
            } finally {
              setMarkingNoShow(false);
            }
          }}>Mark customer no-show</Button>
        )}
        <OrderDetails order={{ ...order, address: order.deliveryAddress }} />
      </div>

      <div className="print:hidden">
        <OrderFeedbackPanel order={order} author={shop?.name || shop?.email || 'Shop team'} />
      </div>

      {shopForReceipt && <PrintReceipt order={order} shop={shopForReceipt} />}
    </div>
  );
}
