'use client';

import { useQuery } from '@tanstack/react-query';
import { ShoppingBag } from 'lucide-react';
import Link from 'next/link';

export default function GroupOrderBar() {
  const { data: groupOrder } = useQuery({
    queryKey: ['group-order'],
    queryFn: () => fetch('/api/v1/customer/orders/group/active').then(r => r.json()),
    enabled: false,
  });

  if (!groupOrder?.data?.orders?.length) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 mx-auto max-w-md">
      <Link
        href="/orders"
        className="flex items-center justify-between rounded-2xl bg-orange-500 px-5 py-3 text-white shadow-lg"
      >
        <div className="flex items-center gap-3">
          <ShoppingBag size={20} />
          <div>
            <p className="text-sm font-bold">
              {groupOrder.data.orders.length} orders from {groupOrder.data.orders.length} shops
            </p>
            <p className="text-xs opacity-80">View all orders</p>
          </div>
        </div>
        <span className="text-lg font-bold">
          PKR {Number(groupOrder.data.totalAmount).toLocaleString()}
        </span>
      </Link>
    </div>
  );
}
