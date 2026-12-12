'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { Dialog } from 'radix-ui';
import { MapPin, Navigation, X } from 'lucide-react';
import type { CustomerAddress } from '@/features/orders/types';
import { DeliveryZonePicker } from '@/src/components/DeliveryZonePicker';
import type { DeliveryZone } from '@/src/lib/deliveryZones';

type Point = { lat: number; lng: number };

type Props = {
  open: boolean;
  onClose: () => void;
  currentZoneId: string | null;
  selectedAddressId?: string;
  addresses: CustomerAddress[];
  zones: DeliveryZone[];
  zonesLoading: boolean;
  zonesFailed: boolean;
  retryZones: () => void;
  locating: boolean;
  locationMessage: string;
  suggestion: { point: Point; zone: DeliveryZone | null } | null;
  onDetect: () => void;
  onConfirmPin: (point: Point) => void;
  onSelectZone: (zone: DeliveryZone) => void;
  onSelectAddress: (address: CustomerAddress) => void;
};

export function LocationSheet(props: Props) {
  if (!props.open) return null;
  return <LocationOptions {...props} />;
}

function LocationOptions({
  onClose, currentZoneId, selectedAddressId, addresses, zones, zonesLoading, zonesFailed, retryZones,
  locating, locationMessage, suggestion, onDetect, onConfirmPin, onSelectZone, onSelectAddress,
}: Props) {
  const [pendingZone, setPendingZone] = useState<DeliveryZone | null>();
  const previousFocus = useRef<HTMLElement | null>(null);
  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-[110] bg-black/45" />
      <Dialog.Content aria-describedby={undefined}
        onOpenAutoFocus={() => { previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; }}
        onCloseAutoFocus={event => { event.preventDefault(); previousFocus.current?.focus(); }}
        className="fixed inset-x-0 bottom-0 z-[111] mx-auto max-h-[85dvh] w-full max-w-lg space-y-4 overflow-auto rounded-t-3xl bg-background p-5 text-foreground sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:rounded-3xl">
      <header className="flex items-center justify-between gap-3">
        <Dialog.Title className="text-lg font-bold">Deliver to</Dialog.Title>
        <Dialog.Close type="button" aria-label="Close delivery picker" className="rounded-full p-2"><X size={20} /></Dialog.Close>
      </header>
      {addresses.length > 0 && <div className="grid gap-2">
        <h3 className="text-sm font-semibold">Saved addresses</h3>
        {addresses.map(address => (
          <button key={address.id} type="button" aria-pressed={address.id === selectedAddressId}
            className="flex items-center gap-3 rounded-xl border border-border p-3 text-left aria-pressed:border-orange-500"
            onClick={() => onSelectAddress(address)}>
            <MapPin size={18} />
            <span className="grid"><strong>{address.label}</strong><span className="text-sm text-muted-foreground">{address.addressLine1}, {address.city}</span></span>
          </button>
        ))}
      </div>}
      <button type="button" className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-border px-3 text-left transition hover:border-orange-500/60 disabled:opacity-60" onClick={onDetect} disabled={locating}>
        <Navigation size={18} className={locating ? 'animate-pulse text-orange-500' : ''} /> {locating ? 'Finding your location…' : 'Use my current location'}
      </button>
      <p className={locating || locationMessage ? 'rounded-xl bg-muted/70 px-3 py-2 text-xs font-medium text-foreground' : 'sr-only'} role="status">
        {locating ? 'Allow location access if your browser asks.' : locationMessage}
      </p>
      {suggestion && <div className="rounded-xl bg-orange-500/10 p-3">
        <p className="mb-2 text-sm">
          {suggestion.zone
            ? `Your current location is near ${suggestion.zone.name}. Use your location to find restaurants that deliver there?`
            : 'Location found. Use it to find restaurants that deliver there?'}
        </p>
        <button type="button" onClick={() => onConfirmPin(suggestion.point)} className="rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white">
          Yes, use my current location
        </button>
      </div>}
      <h3 className="text-sm font-semibold">Choose a delivery area</h3>
      {zonesLoading && <p className="text-sm" role="status">Loading delivery areas…</p>}
      {!zonesLoading && zonesFailed && <button type="button" onClick={retryZones} className="text-sm underline">Could not load areas. Retry</button>}
      {!zonesLoading && !zonesFailed && !zones.length && <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Delivery areas are not available yet. You can keep browsing.</p>
        <button type="button" onClick={retryZones} className="text-sm underline">Check for delivery areas again</button>
      </div>}
      <DeliveryZonePicker zones={zones} value={pendingZone === undefined ? currentZoneId : pendingZone?.id ?? null} onChange={setPendingZone} />
      {pendingZone && <button type="button" onClick={() => onSelectZone(pendingZone)} className="block w-full rounded-xl bg-orange-600 p-3 font-bold text-white">Deliver to {pendingZone.name}</button>}
      <Link href="/profile#addresses" onClick={onClose} className="block text-sm font-semibold text-orange-700 dark:text-orange-400">Manage saved addresses</Link>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
