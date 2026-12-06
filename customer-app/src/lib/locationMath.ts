import type { LocationState } from '@/src/providers/LocationContext';

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export type ShopDeliveryMetrics = {
  distanceKm: number | null;
  withinRadius: boolean;
  sameCity: boolean;
  etaMinutes: number;
  deliveryFee: number | null;
  freeDeliveryMin: number | null;
};

type MetricShopInput = {
  distanceKm?: number | null;
  deliveryFee?: string | number | null;
  estimatedDeliveryMinutes?: number | null;
  profile?: { city?: string | null } | null;
  settings?: {
    latitude?: number | null;
    longitude?: number | null;
    serviceRadiusKm?: number | null;
    avgPrepTimeMins?: number | null;
    deliveryFee?: string | number | null;
    freeDeliveryMin?: string | number | null;
  } | null;
};

function toNum(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export function getShopDeliveryMetrics(
  userLocation: LocationState | null | undefined,
  shop: MetricShopInput
): ShopDeliveryMetrics {
  const prep = shop.settings?.avgPrepTimeMins ?? 20;
  const shopLat = shop.settings?.latitude ?? null;
  const shopLng = shop.settings?.longitude ?? null;
  const radiusKm = shop.settings?.serviceRadiusKm ?? 8;
  const fee = toNum(shop.deliveryFee ?? shop.settings?.deliveryFee);
  const freeMin = toNum(shop.settings?.freeDeliveryMin);

  const userCity = userLocation?.city?.trim().toLowerCase() ?? '';
  const shopCity = shop.profile?.city?.trim().toLowerCase() ?? '';
  const sameCity = Boolean(userCity && shopCity && (userCity.includes(shopCity) || shopCity.includes(userCity)));

  const hasValidUserCoords =
    Boolean(userLocation?.hasPin) &&
    Number.isFinite(userLocation!.lat) &&
    Number.isFinite(userLocation!.lng) &&
    !(userLocation!.lat === 0 && userLocation!.lng === 0);

  const hasValidShopCoords =
    shopLat !== null &&
    shopLng !== null &&
    Number.isFinite(shopLat) &&
    Number.isFinite(shopLng) &&
    !(shopLat === 0 && shopLng === 0);

  if (hasValidUserCoords && hasValidShopCoords) {
    const rawKm = shop.distanceKm ?? haversineDistanceKm(userLocation!.lat, userLocation!.lng, shopLat!, shopLng!);
    const distanceKm = Math.round(rawKm * 10) / 10;
    const travelMins = Math.min(45, Math.max(4, Math.round(distanceKm * 2.5)));
    return {
      distanceKm,
      withinRadius: rawKm <= radiusKm,
      sameCity,
      etaMinutes: shop.estimatedDeliveryMinutes ?? prep + travelMins,
      deliveryFee: fee,
      freeDeliveryMin: freeMin,
    };
  }

  return {
    distanceKm: null,
    withinRadius: true,
    sameCity,
    etaMinutes: shop.estimatedDeliveryMinutes ?? prep,
    deliveryFee: fee,
    freeDeliveryMin: freeMin,
  };
}
