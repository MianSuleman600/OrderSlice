// src/utils/geo.utils.ts
//
// Haversine distance calculator for delivery geofencing.
// Pure functions — no external dependencies.

const EARTH_RADIUS_KM = 6_371;

/** Convert degrees to radians. */
function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

/**
 * Calculate the great-circle distance between two points using the
 * Haversine formula.  Returns distance in kilometres.
 *
 * @see https://en.wikipedia.org/wiki/Haversine_formula
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) ** 2;

  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Check whether a customer coordinate falls within the shop's service radius.
 * Returns `true` if all required coordinates are provided and the distance
 * is within the radius.  If any coordinate is missing, returns `true`
 * (permissive — don't block orders when geo data is incomplete).
 */
export function isWithinServiceRadius(
  shopLat:  number | null | undefined,
  shopLng:  number | null | undefined,
  custLat:  number | null | undefined,
  custLng:  number | null | undefined,
  radiusKm: number,
): boolean {
  // If any coordinate is missing, allow the order (permissive fallback)
  if (
    shopLat == null || shopLng == null ||
    custLat == null || custLng == null
  ) {
    return true;
  }

  return haversineDistanceKm(shopLat, shopLng, custLat, custLng) <= radiusKm;
}
