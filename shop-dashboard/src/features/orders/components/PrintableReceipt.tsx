'use client';

import { useRef } from 'react';
import { Printer, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatPKR } from '@/src/features/home/utils/currency';
import type { Order } from '../schemas/orderSchemas';
import { getOrderTypeLabel } from '../utils/orderUtils';
import { cn } from '@/lib/utils';

interface PrintableReceiptProps {
  order: Order;
  shopName?: string;
  isLoading?: boolean;
}

export function PrintableReceipt({ order, shopName, isLoading }: PrintableReceiptProps) {
  const receiptRef = useRef<HTMLDivElement>(null);

  const handlePrint = () => {
    window.print();
  };

  if (isLoading) {
    return (
      <Button variant="outline" size="sm" disabled>
        <Loader2 className="h-4 w-4 mr-1 animate-spin" />
        Loading...
      </Button>
    );
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={handlePrint} aria-label="Print receipt">
        <Printer className="h-4 w-4 mr-1" />
        Print Receipt
      </Button>

      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .print-receipt,
          .print-receipt * {
            visibility: visible;
          }
          .print-receipt {
            display: block !important;
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
        }
      `}</style>

      <div ref={receiptRef} className="print-receipt hidden">
        <div className="p-8 max-w-sm mx-auto text-center">
          <h2 className="text-xl font-bold">{shopName || 'Restaurant'}</h2>
          <p className="text-sm text-gray-500 mb-4">Order Receipt</p>
          <hr className="border-dashed mb-4" />

          <div className="text-left space-y-1 mb-4">
            <p className="text-sm"><strong>Order:</strong> #{order.id.slice(-8).toUpperCase()}</p>
            <p className="text-sm"><strong>Date:</strong> {order.createdAt ? new Date(order.createdAt).toLocaleString() : `${order.date} ${order.time}`}</p>
            <p className="text-sm"><strong>Type:</strong> {getOrderTypeLabel(order.orderType)}</p>
            <p className="text-sm"><strong>Customer:</strong> {order.customerName}</p>
            {order.customerPhone && <p className="text-sm"><strong>Phone:</strong> {order.customerPhone}</p>}
          </div>

          <hr className="border-dashed mb-4" />

          <div className="text-left space-y-2 mb-4">
            {order.items.map((item, idx) => (
              <div key={item.id || idx} className="flex justify-between text-sm">
                <span>{item.quantity}x {item.name}{item.variation ? ` (${item.variation})` : ''}</span>
                <span>{formatPKR(item.price * item.quantity)}</span>
              </div>
            ))}
          </div>

          <hr className="border-dashed mb-4" />

          <div className="text-left space-y-1">
            <div className="flex justify-between text-sm">
              <span>Subtotal</span>
              <span>{formatPKR(order.subtotal)}</span>
            </div>
            {order.deliveryFee > 0 && (
              <div className="flex justify-between text-sm">
                <span>Delivery Fee</span>
                <span>{formatPKR(order.deliveryFee)}</span>
              </div>
            )}
            {order.discount > 0 && (
              <div className="flex justify-between text-sm">
                <span>Discount</span>
                <span>-{formatPKR(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold">
              <span>Total</span>
              <span>{formatPKR(order.amount)}</span>
            </div>
          </div>

          <hr className="border-dashed mt-4 mb-4" />

          <p className="text-xs text-gray-400">Thank you for your order!</p>
          <p className="text-xs text-gray-400 mt-1">{new Date().toLocaleTimeString()}</p>
        </div>
      </div>
    </>
  );
}
