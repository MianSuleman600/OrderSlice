'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { TableCell, TableRow } from '@/components/ui/table';
import {
  Bike,
  CheckCircle,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  Eye,
  LifeBuoy,
  MessageSquareText,
  PackageCheck,
  Phone,
  Printer,
  XCircle,
} from 'lucide-react';
import { Order, OrderStatus } from '@/src/features/orders/schemas/orderSchemas';
import { formatPKR, getOrderTypeLabel, getStatusUI } from '@/src/features/orders/utils/orderUtils';
import { toast } from 'react-hot-toast';
import { PrintReceipt } from '@/src/components/PrintReceipt';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { cn } from '@/lib/utils';
import { useIsMounted } from '@/src/hooks/useIsMounted';
import { useRouter } from 'next/navigation';
import { OrderSlaTimer } from '@/src/features/orders/components/OrderSlaTimer';

interface OrderRowProps {
  order: Order;
  onStatusChange: (id: string, newStatus: OrderStatus) => void;
  onViewDetails: (id: string) => void;
  isUpdating?: boolean;
}

export function OrderRow({ order, onStatusChange, onViewDetails, isUpdating = false }: OrderRowProps) {
  const { shop } = useShop();
  const isMounted = useIsMounted();
  const router = useRouter();
  const statusUI = getStatusUI(order.status);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);

  const canPrint = !['new', 'cancelled'].includes(order.status);
  const shortId = order.id.slice(-6).toUpperCase();

  const handleRowPrint = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (!shop) {
      toast.error('Shop settings loading...');
      return;
    }
    window.print();
  };

  const shopForReceipt = shop
    ? {
        name: shop.name || 'OrderSlice Shop',
        address: 'Main Street, City',
        phone: shop.email || '',
        footerNote: 'Thank you for your order!',
      }
    : null;

  const orderLocation = order.deliveryAddress || 'Counter / walk-in';

  return (
    <>
    <TableRow
      className="group cursor-pointer select-none border-b border-border/50 transition-all hover:bg-muted/30"
      onClick={() => onViewDetails(order.id)}
    >
      <TableCell className="px-6">
        <div className="flex items-center gap-2">
          <div className="h-2 w-1 rounded-full bg-primary/40 transition-colors group-hover:bg-primary" />
          <span className="rounded bg-muted px-2 py-1 font-mono text-[12px] font-black text-foreground/80">
            #{shortId}
          </span>
        </div>
      </TableCell>

      <TableCell className="text-left">
        <div className="flex flex-col gap-1">
          <span className="text-sm font-bold text-foreground">{order.customerName}</span>
          <div className="flex items-center gap-1 text-[10px] font-black uppercase tracking-tighter text-muted-foreground">
            <Phone className="h-2.5 w-2.5" />
            {order.customerPhone || orderLocation}
          </div>
        </div>
      </TableCell>

      <TableCell className="text-left">
        <span
          className={cn(
            'rounded-md border px-2 py-0.5 text-[9px] font-black uppercase tracking-widest',
            order.orderType === 'delivery'
              ? 'border-blue-500/20 bg-blue-500/10 text-blue-600'
              : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-600',
          )}
        >
          {getOrderTypeLabel(order.orderType)}
        </span>
      </TableCell>

      <TableCell className="whitespace-nowrap text-left">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-black text-foreground">{order.time}</span>
          <span className="text-[10px] font-medium text-muted-foreground">{order.date}</span>
          <OrderSlaTimer createdAt={order.createdAt} date={order.date} time={order.time} status={order.status} />
        </div>
      </TableCell>

      <TableCell className="text-left text-sm font-black text-foreground">{formatPKR(order.amount)}</TableCell>

      <TableCell className="text-left">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-bold uppercase text-muted-foreground opacity-70">
            {order.paymentType === 'jazzcash' ? 'JazzCash' :
             order.paymentType === 'easypaisa' ? 'EasyPaisa' :
             order.paymentType === 'cash' ? 'COD' : order.paymentType}
          </span>
          {order.paymentType !== 'cash' && (
            <span className={cn(
              'rounded-full px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider',
              order.paymentStatus === 'paid'
                ? 'bg-green-100 text-green-700'
                : 'bg-amber-100 text-amber-700'
            )}>
              {order.paymentStatus === 'paid' ? 'Paid' : 'Pending'}
            </span>
          )}
        </div>
      </TableCell>

<TableCell className="text-center">
        <div className={cn(
          'inline-flex rounded-full border px-3 py-1 text-[9px] font-black uppercase tracking-[0.15em] shadow-sm transition-all',
          statusUI.class,
          isUpdating && 'animate-pulse opacity-70'
        )}>
          {isUpdating ? (
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full border border-current animate-spin" style={{ borderTopColor: 'transparent' }} />
              Updating...
            </span>
          ) : statusUI.label}
        </div>
      </TableCell>

<TableCell className="text-center" onClick={(event) => event.stopPropagation()}>
        {isMounted && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                disabled={isUpdating}
                className={cn(
                  'group/btn h-9 gap-2 border-border px-3 font-black shadow-sm hover:bg-muted',
                  isUpdating && 'opacity-60 cursor-wait'
                )}
              >
                {isUpdating ? (
                  <>
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    <span className="text-[10px] uppercase tracking-widest">Processing</span>
                  </>
                ) : (
                  <>
                    <span className="text-[10px] uppercase tracking-widest">Process</span>
                    <ChevronDown className="h-3.5 w-3.5 opacity-50 transition-transform group-hover/btn:translate-y-0.5" />
                  </>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-xl border-border bg-popover/95 p-2 shadow-2xl backdrop-blur-sm">
              <div className="mb-1 px-2 py-1.5">
                <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/60">Next Best Action</p>
              </div>

              {order.status === 'new' && (
                <>
                  <DropdownMenuItem onClick={() => onStatusChange(order.id, 'accepted')} className="cursor-pointer rounded-lg font-bold text-blue-600 focus:bg-blue-50 focus:text-blue-700">
                    <CheckCircle className="mr-2 h-4 w-4" /> Confirm Order
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setCancelDialogOpen(true)} className="cursor-pointer rounded-lg font-bold text-destructive focus:bg-destructive/5 focus:text-destructive">
                    <XCircle className="mr-2 h-4 w-4" /> Cancel Order
                  </DropdownMenuItem>
                </>
              )}

              {order.status === 'accepted' && (
                <DropdownMenuItem onClick={() => onStatusChange(order.id, 'preparing')} className="cursor-pointer rounded-lg font-bold text-orange-600 focus:bg-orange-50 focus:text-orange-700">
                  <ChefHat className="mr-2 h-4 w-4" /> Start Preparing
                </DropdownMenuItem>
              )}

              {order.status === 'preparing' && (
                <DropdownMenuItem onClick={() => onStatusChange(order.id, 'ready')} className="cursor-pointer rounded-lg font-bold text-emerald-600 focus:bg-emerald-50 focus:text-emerald-700">
                  <PackageCheck className="mr-2 h-4 w-4" /> Mark Ready
                </DropdownMenuItem>
              )}

              {order.status === 'ready' && (
                <DropdownMenuItem
                  onClick={() => onStatusChange(order.id, order.orderType === 'delivery' ? 'dispatched' : 'delivered')}
                  className="cursor-pointer rounded-lg font-bold text-purple-600 focus:bg-purple-50 focus:text-purple-700"
                >
                  {order.orderType === 'delivery' ? <Bike className="mr-2 h-4 w-4" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                  {order.orderType === 'delivery' ? 'Send for Delivery' : 'Hand Over to Customer'}
                </DropdownMenuItem>
              )}

              <DropdownMenuSeparator className="my-2" />
              <DropdownMenuItem onClick={() => onViewDetails(order.id)} className="cursor-pointer rounded-lg text-[10px] font-black uppercase tracking-widest opacity-70">
                <Eye className="mr-2 h-4 w-4" /> Open Details
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onViewDetails(order.id)} className="cursor-pointer rounded-lg text-[10px] font-black uppercase tracking-widest text-primary">
                <MessageSquareText className="mr-2 h-4 w-4" /> Order Feedback
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => router.push(`/dashboard/support?orderId=${order.id}&subject=${encodeURIComponent(`Issue with order ${order.id}`)}`)}
                className="cursor-pointer rounded-lg text-[10px] font-black uppercase tracking-widest text-primary"
              >
                <LifeBuoy className="mr-2 h-4 w-4" /> Raise Issue
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </TableCell>

      <TableCell className="text-center hidden sm:table-cell" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-center">
          <Button
            size="icon"
            variant="outline"
            disabled={!canPrint}
            onClick={handleRowPrint}
            className={cn(
              'h-9 w-9 rounded-xl transition-all',
              canPrint
                ? 'border-border text-foreground shadow-sm hover:border-primary hover:bg-primary hover:text-white'
                : 'opacity-30 cursor-not-allowed border-dashed border-muted-foreground/30 text-muted-foreground/30',
            )}
            title={canPrint ? 'Print receipt' : 'Cannot print receipt for new/cancelled orders'}
          >
            <Printer className="h-4 w-4" />
          </Button>

          {isMounted && shopForReceipt && canPrint && (
            <div className="hidden p-0 m-0 print:fixed print:inset-0 print:z-9999 print:block print:bg-white">
              <PrintReceipt order={order} shop={shopForReceipt} />
            </div>
          )}
        </div>
      </TableCell>
    </TableRow>

      {/* Cancel confirmation dialog */}
      <AlertDialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Order #{shortId}?</AlertDialogTitle>
            <AlertDialogDescription>
              This will cancel the order for <strong>{order.customerName}</strong> ({formatPKR(order.amount)}).
              {order.status === 'preparing' || order.status === 'ready'
                ? ' Stock was already consumed - manual inventory adjustment required.'
                : ''}
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Order</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { setCancelDialogOpen(false); onStatusChange(order.id, 'cancelled'); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Yes, Cancel Order
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
