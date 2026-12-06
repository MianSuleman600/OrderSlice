'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { useAddresses } from '@/features/profile/hooks/useAddresses';
import type { CustomerAddress } from '@/features/orders/types';
import { LocationSheet } from '@/src/components/LocationSheet';
import { findZoneByExactName, findZonePath, useDeliveryZones, type DeliveryZone } from '@/src/lib/deliveryZones';
import { haversineDistanceKm } from '@/src/lib/locationMath';

export type LocationState = {
  lat: number;
  lng: number;
  city: string | null;
  area: string | null;
  fullAddress: string | null;
  zoneId: string | null;
  hasPin: boolean;
  isApproximate: boolean;
};

type Selection = { addressId: string; userId: string } | { zoneId: string } | { lat: number; lng: number };
type Point = { lat: number; lng: number };
type Detection = { point: Point; manual: boolean };
const STORAGE_KEY = 'orderslice-delivery-selection-v1';
const LOCATION_TIMEOUT_MS = 10_000;
const LOCATION_WAIT_MS = 15_000;
const LOCATION_TIMEOUT_MESSAGE = 'Location lookup timed out. Check your browser’s location permission and try again.';

const LocationContext = createContext<{
  location: LocationState | null;
  selectedAddress: CustomerAddress | null;
  selectAddress: (address: CustomerAddress) => void;
  isLocationReady: boolean;
  setShowPrompt: (show: boolean) => void;
} | undefined>(undefined);

function readSelection(): Selection | null {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!value || typeof value !== 'object') return null;
    if (typeof value.addressId === 'string' && typeof value.userId === 'string') {
      return { addressId: value.addressId, userId: value.userId };
    }
    if (typeof value.zoneId === 'string') return { zoneId: value.zoneId };
    if (Number.isFinite(value.lat) && Number.isFinite(value.lng)
        && Math.abs(value.lat) <= 90 && Math.abs(value.lng) <= 180) {
      return { lat: value.lat, lng: value.lng };
    }
  } catch { /* Storage can be disabled. */ }
  return null;
}

function nearestLaunchZone(zones: DeliveryZone[], point: Point): DeliveryZone | null {
  let nearest: DeliveryZone | null = null;
  let distance = 35;
  function visit(items: DeliveryZone[]) {
    for (const zone of items) {
      if (zone.level !== 'DISTRICT' && zone.centerLat != null && zone.centerLng != null) {
        const km = haversineDistanceKm(point.lat, point.lng, zone.centerLat, zone.centerLng);
        if (km < distance) {
          distance = km;
          nearest = zone;
        }
      }
      visit(zone.children);
    }
  }
  visit(zones);
  return nearest;
}

export function LocationProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, isLoading: authLoading } = useCustomer();
  const addresses = useAddresses(Boolean(user));
  const zones = useDeliveryZones();
  const [selection, setSelection] = useState<Selection | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [prompt, setShowPrompt] = useState(false);
  const [promptDismissed, setPromptDismissed] = useState(false);
  const [detection, setDetection] = useState<Detection | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');
  const autoDetectionStarted = useRef(false);
  const locationRequest = useRef<(() => boolean) | null>(null);
  const manualDetectionStarted = useRef(false);

  useEffect(() => {
    // Browser storage is only available after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelection(readSelection());
    setHydrated(true);
  }, []);

  const closePrompt = useCallback(() => {
    locationRequest.current?.();
    setLocating(false);
    setDetection(null);
    setLocationMessage('');
    setPromptDismissed(true);
    setShowPrompt(false);
  }, []);

  useEffect(() => () => { locationRequest.current?.(); }, []);

  const setDelivery = useCallback((value: Selection | null) => {
    setSelection(value);
    try {
      if (value) localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
      else localStorage.removeItem(STORAGE_KEY);
    } catch { /* Selection stays available in memory. */ }
    closePrompt();
  }, [closePrompt]);

  const selectAddress = useCallback((address: CustomerAddress) => {
    if (user) setDelivery({ addressId: address.id, userId: user.id });
  }, [setDelivery, user]);

  const explicitAddress = selection && 'addressId' in selection && selection.userId === user?.id
    ? addresses.data?.find(address => address.id === selection.addressId)
    : undefined;
  const selectedAddress = explicitAddress ?? ((!selection || 'addressId' in selection)
    ? addresses.data?.find(address => address.isDefault) ?? addresses.data?.[0]
    : null) ?? null;
  const zoneId = selectedAddress
    ? selectedAddress.zoneId ?? findZoneByExactName(zones.data ?? [], selectedAddress.city)?.id ?? null
    : selection && 'zoneId' in selection ? selection.zoneId : null;
  const zonePath = zoneId ? findZonePath(zones.data ?? [], zoneId) : [];
  const zone = zonePath.at(-1);
  const town = zonePath.find(item => item.level === 'TOWN') ?? zone;
  const point = selectedAddress
    ? (selectedAddress.latitude != null && selectedAddress.longitude != null
      ? { lat: selectedAddress.latitude, lng: selectedAddress.longitude } : null)
    : selection && 'lat' in selection ? selection : null;
  const matchedPointZone = !zoneId && point ? nearestLaunchZone(zones.data ?? [], point) : null;
  const effectiveZone = zone ?? matchedPointZone;
  const effectiveTown = town ?? (matchedPointZone ? findZonePath(zones.data ?? [], matchedPointZone.id).find(item => item.level === 'TOWN') ?? matchedPointZone : undefined);

  let location: LocationState | null = null;
  if (selectedAddress || zoneId || point) {
    location = {
      lat: point?.lat ?? effectiveZone?.centerLat ?? 0,
      lng: point?.lng ?? effectiveZone?.centerLng ?? 0,
      city: selectedAddress?.city ?? effectiveTown?.name ?? null,
      area: selectedAddress?.label ?? effectiveZone?.name ?? (point ? 'My delivery pin' : null),
      fullAddress: selectedAddress ? [selectedAddress.addressLine1, selectedAddress.city].join(', ') : effectiveZone?.name ?? (point ? 'Current GPS location' : null),
      zoneId: zoneId ?? matchedPointZone?.id ?? null,
      hasPin: point !== null,
      isApproximate: point === null,
    };
  }

  const requestSuggestion = useCallback((manual: boolean) => {
    if (manual) manualDetectionStarted.current = true;
    if (!manual && manualDetectionStarted.current) return;

    locationRequest.current?.();
    setLocating(false);
    setDetection(null);
    setLocationMessage('');
    if (!window.isSecureContext) {
      if (manual) setLocationMessage('Current location requires HTTPS. Open the secure site or choose a delivery area if available.');
      return;
    }
    if (!navigator.geolocation) {
      if (manual) setLocationMessage('Location is unavailable in this browser. Choose a delivery area if available.');
      return;
    }

    setLocating(manual);
    const finish = () => {
      if (locationRequest.current !== finish) return false;
      window.clearTimeout(timer);
      locationRequest.current = null;
      return true;
    };
    const fail = (message: string) => {
      if (!finish()) return;
      setLocating(false);
      if (manual) setLocationMessage(message);
    };
    // The browser's acquisition timeout starts after the permission prompt.
    const timer = window.setTimeout(() => fail(LOCATION_TIMEOUT_MESSAGE), LOCATION_WAIT_MS);
    locationRequest.current = finish;

    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          if (!finish()) return;
          setDetection({ point: { lat: coords.latitude, lng: coords.longitude }, manual });
          setLocating(false);
        },
        ({ code }) => {
          if (code === 1) fail('Location permission was blocked. Allow location in your browser and try again.');
          else if (code === 3) fail(LOCATION_TIMEOUT_MESSAGE);
          else fail('Could not detect your location. Check that location services are on and try again.');
        },
        { enableHighAccuracy: true, timeout: LOCATION_TIMEOUT_MS, maximumAge: 0 },
      );
    } catch {
      fail('This browser could not start location lookup. Check your location settings and try again.');
    }
  }, []);

  const ready = hydrated && !authLoading && (!user || !addresses.isPending);
  const firstPrompt = pathname === '/' && ready && !location && !promptDismissed;
  useEffect(() => {
    if (!firstPrompt || autoDetectionStarted.current || !zones.data?.length || !window.isSecureContext) return;
    let current = true;
    void navigator.permissions?.query({ name: 'geolocation' }).then(permission => {
      if (current && permission.state === 'granted') {
        autoDetectionStarted.current = true;
        requestSuggestion(false);
      }
    }).catch(() => {});
    return () => { current = false; };
  }, [firstPrompt, zones.data, requestSuggestion]);

  const detectedZone = detection ? nearestLaunchZone(zones.data ?? [], detection.point) : null;
  const suggestion = detection && (detection.manual || detectedZone)
    ? { point: detection.point, zone: detectedZone }
    : null;

  return <LocationContext.Provider value={{ location, selectedAddress, selectAddress, isLocationReady: ready, setShowPrompt }}>
    {children}
    <LocationSheet
      open={prompt || firstPrompt}
      onClose={closePrompt}
      currentZoneId={zoneId}
      selectedAddressId={selectedAddress?.id}
      addresses={addresses.data ?? []}
      zones={zones.data ?? []}
      zonesLoading={zones.isPending || (zones.isFetching && !zones.data?.length)}
      zonesFailed={zones.isError}
      retryZones={() => void zones.refetch()}
      locating={locating}
      locationMessage={locationMessage}
      suggestion={suggestion}
      onDetect={() => requestSuggestion(true)}
      onConfirmPin={(pin) => setDelivery(pin)}
      onSelectZone={(newZone) => setDelivery({ zoneId: newZone.id })}
      onSelectAddress={selectAddress}
    />
  </LocationContext.Provider>;
}

export function useLocation() {
  const context = useContext(LocationContext);
  if (!context) throw new Error('useLocation must be used within LocationProvider');
  return context;
}
