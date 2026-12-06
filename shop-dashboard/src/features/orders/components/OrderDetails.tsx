'use client';

import { Order } from '../schemas/orderSchemas';
import { formatPKR, getOrderTypeLabel, getStatusUI } from '../utils/orderUtils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Package, User, MapPin, CreditCard, LucideIcon, Phone, Mail, StickyNote, Store } from 'lucide-react';
import { cn } from '@/lib/utils';

interface OrderDetailsProps {
  order: Order & { address?: string };
}

export function OrderDetails({ order }: OrderDetailsProps) {
  const statusUI = getStatusUI(order.status);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
      <div className="lg:col-span-2 space-y-4 sm:space-y-6">
        <Card className="shadow-sm border-border/50 overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between border-b bg-muted/30 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-primary" />
              <CardTitle className="text-sm font-black uppercase tracking-widest">Items Summary</CardTitle>
            </div>
            <Badge className={cn(statusUI.class, 'font-black px-2.5 py-0.5 text-[10px] uppercase')}>
              {statusUI.label}
            </Badge>
          </CardHeader>

          <CardContent className="p-0">
            <div className="overflow-x-auto scrollbar-hide">
              <Table className="min-w-125 sm:min-w-full">
                <TableHeader className="bg-muted/20">
                  <TableRow className="hover:bg-transparent border-border/50">
                    <TableHead className="h-10 px-4 sm:px-6 text-muted-foreground font-bold uppercase text-[9px] tracking-widest">Description</TableHead>
                    <TableHead className="h-10 text-center text-muted-foreground font-bold uppercase text-[9px] tracking-widest">Qty</TableHead>
                    <TableHead className="h-10 text-right px-4 sm:px-6 text-muted-foreground font-bold uppercase text-[9px] tracking-widest">Unit</TableHead>
                    <TableHead className="h-10 text-right px-4 sm:px-6 text-muted-foreground font-bold uppercase text-[9px] tracking-widest">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {order.items.map((item) => (
                    <TableRow key={item.id} className="hover:bg-muted/5 border-border/40">
                      <TableCell className="px-4 py-3 sm:px-6">
                        <div className="font-bold text-sm text-foreground leading-none">{item.name}</div>
                        {item.variation && (
                          <div className="text-[10px] uppercase font-bold text-primary/70 mt-1.5 inline-block bg-primary/5 px-1.5 py-0.5 rounded">
                            {item.variation}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-center font-mono font-bold text-sm text-foreground">
                        <span className="text-muted-foreground/50 text-[10px] mr-0.5">x</span>{item.quantity}
                      </TableCell>
                      <TableCell className="text-right px-4 sm:px-6 font-bold text-sm text-foreground">
                        {formatPKR(item.price)}
                      </TableCell>
                      <TableCell className="text-right px-4 sm:px-6 font-bold text-sm text-foreground">
                        {formatPKR(item.price * item.quantity)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card shadow-sm overflow-hidden">
          <CardContent className="p-4 sm:p-6 space-y-3">
            <SummaryRow label="Subtotal" value={formatPKR(order.subtotal)} />
            <SummaryRow label="Delivery Fee" value={formatPKR(order.deliveryFee)} />
            <SummaryRow label="Discount" value={formatPKR(order.discount)} />
            <Separator className="border-dashed border-border/60 my-2" />
            <div className="flex justify-between items-center pt-1">
              <span className="text-sm font-black uppercase tracking-[0.2em] text-foreground">Grand Total</span>
              <div className="bg-primary/10 px-3 py-1 rounded-lg">
                <span className="text-xl sm:text-2xl font-black text-primary tabular-nums">
                  {formatPKR(order.amount)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4 sm:space-y-6 print:hidden">
        <InfoCard icon={User} title="Customer">
          <div className="space-y-3">
            <div>
              <div className="font-black text-foreground text-base sm:text-lg leading-tight tracking-tight">{order.customerName}</div>
              {order.needsShopConfirmation && <Badge variant="outline">Call to confirm</Badge>}
              {order.isCustomerNoShow && <Badge variant="destructive">Customer no-show</Badge>}
              {order.recipientPhone && order.recipientPhone !== order.customerPhone && (
                <a className="text-xs underline" href={`tel:${order.recipientPhone}`}>Recipient: {order.recipientPhone}</a>
              )}
              <div className="flex flex-col gap-1 mt-2">
                <div className="flex items-center gap-2 text-xs font-bold text-primary">
                  <Phone className="h-3 w-3" /> {order.customerPhone || 'Not provided'}
                </div>
                {order.customerEmail && (
                  <div className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
                    <Mail className="h-3 w-3" /> {order.customerEmail}
                  </div>
                )}
              </div>
            </div>

            <Separator className="border-border/40" />

            <div className="bg-muted/40 p-3 rounded-xl border border-border/20">
              <div className="flex items-center gap-2 mb-2">
                <MapPin className="h-3 w-3 text-primary" />
                <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Fulfilment</span>
              </div>
              <div className="text-xs font-bold leading-relaxed text-foreground/90 italic">
                {order.address || order.deliveryAddress || 'Counter pickup / walk-in'}
              </div>
            </div>
          </div>
        </InfoCard>

        <InfoCard icon={Store} title="Order Context">
          <div className="space-y-4">
            <SummaryRow label="Type" value={getOrderTypeLabel(order.orderType)} />
            <SummaryRow label="Payment" value={
              order.paymentType === 'jazzcash' ? 'JazzCash' :
              order.paymentType === 'easypaisa' ? 'EasyPaisa' :
              order.paymentType === 'cash' ? 'Cash on Delivery' :
              order.paymentType
            } />
            <SummaryRow label="Payment Status" value={
              <Badge variant="outline" className={cn(
                'uppercase text-[9px] font-black px-2 py-0',
                order.paymentStatus === 'paid'
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                  : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
              )}>
                {order.paymentStatus}
              </Badge>
            } />
            {order.tableNumber && <SummaryRow label="Table" value={order.tableNumber} />}
          </div>
        </InfoCard>

        {order.notes && (
          <InfoCard icon={StickyNote} title="Kitchen Notes">
            <p className="text-sm leading-relaxed text-foreground/90">{order.notes}</p>
          </InfoCard>
        )}

        <InfoCard icon={CreditCard} title="Manager Hint">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Inventory is reserved when the order is created and consumed automatically when you move the order to <span className="font-bold text-foreground">Preparing</span>.
          </p>
        </InfoCard>
      </div>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between items-center text-sm gap-3">
      <span className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">{label}</span>
      <div className="font-bold text-foreground text-right">{value}</div>
    </div>
  );
}

function InfoCard({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: React.ReactNode }) {
  return (
    <Card className="border-border/50 bg-card text-card-foreground shadow-sm overflow-hidden rounded-2xl">
      <CardHeader className="py-2.5 px-5 border-b bg-muted/20">
        <CardTitle className="text-[10px] font-black uppercase flex items-center gap-2 tracking-[0.15em] text-muted-foreground/80">
          <Icon className="h-3.5 w-3.5 text-primary/70" /> {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-5">{children}</CardContent>
    </Card>
  );
}
