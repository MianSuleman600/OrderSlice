'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useLocation } from '@/src/providers/LocationContext';
import { orderApi } from '../api/orderApi';
import type { Order } from '../types';

export function ReorderPanel({ order }: { order: Order }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const panel = useRef<HTMLElement>(null);
  const { selectedAddress, setShowPrompt, isLocationReady } = useLocation();
  const [fulfillment, setFulfillment] = useState<'delivery' | 'takeaway'>(order.orderType === 'delivery' || order.orderType === 'online' ? 'delivery' : 'takeaway');
  const [result, setResult] = useState<{ unavailable: string[]; cartPath: string } | null>(null);
  const addressHasPin = selectedAddress?.latitude != null && selectedAddress.longitude != null;

  useEffect(() => {
    if (window.location.hash === '#reorder') panel.current?.scrollIntoView();
  }, []);

  const mutation = useMutation({
    mutationFn: (input: Parameters<typeof orderApi.reorder>[1]) => orderApi.reorder(order.id, input),
    onSuccess: async (data, input) => {
      await queryClient.invalidateQueries({ queryKey: ['customer-cart'] });
      const cartPath = input.fulfillment === 'takeaway' ? '/cart?fulfillment=takeaway' : '/cart';
      if (data.unavailable.length) {
        setResult({ unavailable: data.unavailable, cartPath });
        return;
      }
      toast.success('Items added at current prices. Review your cart to order.');
      router.push(cartPath);
    },
  });

  return (
    <section ref={panel} id="reorder" className="scroll-mt-20 space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="font-bold">Order again</h2>
      <p className="text-sm text-muted-foreground">Add available items at today’s prices and review them in your cart.</p>
      {result ? (
        <div role="status" className="space-y-2 text-sm">
          <p>These items couldn’t be added: {result.unavailable.join(', ')}.</p>
          <Link href={result.cartPath} className="font-semibold text-primary underline">Review available items in cart</Link>
        </div>
      ) : (
        <>
          <label className="grid gap-1 text-sm font-medium">
            Order type
            <select value={fulfillment} disabled={mutation.isPending} onChange={event => {
              setFulfillment(event.target.value === 'takeaway' ? 'takeaway' : 'delivery');
              mutation.reset();
            }} className="min-h-11 rounded-lg border border-border bg-background px-3">
              <option value="delivery">Delivery</option>
              <option value="takeaway">Pick up at the restaurant</option>
            </select>
          </label>
          {fulfillment === 'delivery' && <div className="space-y-2 text-sm">
            <p>{addressHasPin ? `${selectedAddress.label} · ${selectedAddress.addressLine1}, ${selectedAddress.city}` : 'Choose a saved delivery address with a map pin to check coverage.'}</p>
            <button type="button" disabled={mutation.isPending} onClick={() => { mutation.reset(); setShowPrompt(true); }} className="font-semibold text-primary underline">{addressHasPin ? 'Change delivery address' : 'Choose delivery address'}</button>
            {!addressHasPin && <Link href="/profile#addresses" className="ml-4 font-semibold text-primary underline">Manage addresses</Link>}
          </div>}
          {mutation.isError && <div role="alert" className="text-sm text-destructive">
            <p>{mutation.error.message}</p>
            <Link href="/cart" className="underline">View cart</Link>
          </div>}
          <button type="button" disabled={mutation.isPending || (fulfillment === 'delivery' && (!isLocationReady || !addressHasPin))}
            onClick={() => {
              if (fulfillment === 'takeaway') mutation.mutate({ fulfillment });
              else if (selectedAddress && addressHasPin) mutation.mutate({ fulfillment, addressId: selectedAddress.id });
            }} className="min-h-11 w-full rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">
            {mutation.isPending ? 'Checking availability…' : 'Add items to cart'}
          </button>
        </>
      )}
    </section>
  );
}
