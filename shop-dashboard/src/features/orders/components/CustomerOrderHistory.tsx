'use client';

import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Users, ChevronDown, ChevronRight, Loader2, Inbox } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { Order } from '@/src/features/orders/schemas/orderSchemas';
import { formatPKR } from '@/src/features/home/utils/currency';

type CustomerSummary = {
  key: string;
  name: string;
  phone: string;
  totalOrders: number;
  totalSpent: number;
  favoriteItem: string;
  lastOrderDate: string;
  orders: Order[];
};

interface CustomerOrderHistoryProps {
  orders: Order[];
  isLoading?: boolean;
  error?: Error | null;
}

function getFavoriteItem(orders: Order[]): string {
  const itemCounts = new Map<string, number>();
  orders.forEach((order) => {
    order.items.forEach((item) => {
      itemCounts.set(item.name, (itemCounts.get(item.name) ?? 0) + item.quantity);
    });
  });
  let maxCount = 0;
  let favorite = '';
  itemCounts.forEach((count, name) => {
    if (count > maxCount) {
      maxCount = count;
      favorite = name;
    }
  });
  return favorite || 'N/A';
}

export function CustomerOrderHistory({ orders, isLoading, error }: CustomerOrderHistoryProps) {
  const [expandedCustomer, setExpandedCustomer] = useState<string | null>(null);

  const customers = useMemo(() => {
    const groups = new Map<string, CustomerSummary>();

    orders.forEach((order) => {
      const key = `${order.customerName}|${order.customerPhone || 'no-phone'}`;
      const existing = groups.get(key);

      if (existing) {
        existing.totalOrders += 1;
        existing.totalSpent += order.amount;
        existing.orders.push(order);
        const orderDate = order.createdAt || `${order.date} ${order.time}`;
        if (orderDate > existing.lastOrderDate) {
          existing.lastOrderDate = orderDate;
        }
      } else {
        groups.set(key, {
          key,
          name: order.customerName,
          phone: order.customerPhone || 'N/A',
          totalOrders: 1,
          totalSpent: order.amount,
          favoriteItem: 'N/A',
          lastOrderDate: order.createdAt || `${order.date} ${order.time}`,
          orders: [order],
        });
      }
    });

    groups.forEach((customer) => {
      customer.favoriteItem = getFavoriteItem(customer.orders);
    });

    return Array.from(groups.values()).sort((a, b) => b.totalSpent - a.totalSpent);
  }, [orders]);

  const totalRepeatCustomers = customers.filter((c) => c.totalOrders > 1).length;
  const totalUniqueCustomers = customers.length;

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              Customer Order History
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Repeat customers, total spend, and favorite items
            </p>
          </div>
          <div className="flex gap-4">
            <div className="text-center">
              <p className="text-2xl font-bold">{totalUniqueCustomers}</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Customers</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold">{totalRepeatCustomers}</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Repeat</p>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : error ? (
          <div className="text-center py-8 text-sm text-destructive">
            Failed to load customer data
          </div>
        ) : customers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Inbox className="h-12 w-12 text-muted-foreground/40 mb-4" />
            <p className="text-lg font-medium text-muted-foreground">No customer data yet</p>
            <p className="text-sm text-muted-foreground/60 mt-1">
              Customer history will appear once orders start coming in
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest">Customer</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest text-right">Orders</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest text-right">Total Spent</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest">Favorite</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest">Last Order</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.slice(0, 30).map((customer) => (
                  <>
                    <TableRow
                      key={customer.key}
                      className="cursor-pointer hover:bg-muted/20"
                      onClick={() => setExpandedCustomer(expandedCustomer === customer.key ? null : customer.key)}
                    >
                      <TableCell>
                        <p className="text-sm font-medium">{customer.name}</p>
                        <p className="text-[10px] text-muted-foreground">{customer.phone}</p>
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant={customer.totalOrders > 5 ? 'default' : 'secondary'}>
                          {customer.totalOrders}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right text-sm font-bold font-mono">{formatPKR(customer.totalSpent)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground truncate max-w-32">{customer.favoriteItem}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {format(new Date(customer.lastOrderDate), 'PP')}
                      </TableCell>
                      <TableCell>
                        {expandedCustomer === customer.key ? (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        )}
                      </TableCell>
                    </TableRow>
                    {expandedCustomer === customer.key && (
                      <TableRow key={`detail-${customer.key}`}>
                        <TableCell colSpan={6} className="bg-muted/20 p-4">
                          <div className="space-y-2">
                            <p className="text-xs font-black uppercase tracking-wider text-muted-foreground">Order History</p>
                            {customer.orders.slice(0, 10).map((order, idx) => (
                              <div key={order.id || idx} className="flex items-center justify-between text-sm border-b pb-2 last:border-0">
                                <div>
                                  <span className="font-mono text-xs">#{order.id.slice(-6).toUpperCase()}</span>
                                  <span className="ml-2 text-xs text-muted-foreground">
                                    {order.items.map(i => i.name).join(', ').slice(0, 60)}...
                                  </span>
                                </div>
                                <div className="flex items-center gap-3">
                                  <Badge variant={order.status === 'delivered' ? 'default' : 'secondary'} className="text-[9px]">
                                    {order.status}
                                  </Badge>
                                  <span className="font-mono text-sm font-bold">{formatPKR(order.amount)}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                          {customer.orders.length > 10 && (
                            <p className="text-xs text-muted-foreground mt-2">
                              ...and {customer.orders.length - 10} more orders
                            </p>
                          )}
                        </TableCell>
                      </TableRow>
                    )}
                  </>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
