export type GeoPoint = {
  latitude: number;
  longitude: number;
};

/** Approximate city centers used to place demo profiles and geocode profile locations. */
export const CITY_COORDS: Record<string, GeoPoint> = {
  'lagos, nigeria': { latitude: 6.5244, longitude: 3.3792 },
  'victoria island': { latitude: 6.4281, longitude: 3.4219 },
  ikeja: { latitude: 6.6018, longitude: 3.3515 },
  'abuja, nigeria': { latitude: 9.0765, longitude: 7.3986 },
  abuja: { latitude: 9.0765, longitude: 7.3986 },
  'accra, ghana': { latitude: 5.6037, longitude: -0.187 },
  'ibadan, nigeria': { latitude: 7.3775, longitude: 3.947 },
  'enugu, nigeria': { latitude: 6.4407, longitude: 7.4934 },
};

const EARTH_RADIUS_M = 6_371_000;

export function hashOffset(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  const latOffset = ((hash % 1000) / 1000 - 0.5) * 0.08;
  const lngOffset = (((hash >> 10) % 1000) / 1000 - 0.5) * 0.08;
  return { latOffset, lngOffset };
}

export function geocodeLocationLabel(label: string | null | undefined, seedId?: string): GeoPoint | null {
  const key = (label ?? '').trim().toLowerCase();
  if (!key) return null;

  for (const [city, point] of Object.entries(CITY_COORDS)) {
    if (key.includes(city) || city.includes(key)) {
      if (!seedId) return point;
      const { latOffset, lngOffset } = hashOffset(seedId);
      return {
        latitude: point.latitude + latOffset,
        longitude: point.longitude + lngOffset,
      };
    }
  }

  if (!seedId) return null;
  const { latOffset, lngOffset } = hashOffset(`${seedId}:${key}`);
  const fallback = CITY_COORDS['lagos, nigeria'];
  return {
    latitude: fallback.latitude + latOffset,
    longitude: fallback.longitude + lngOffset,
  };
}

export function distanceMeters(a: GeoPoint, b: GeoPoint) {
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLng = ((b.longitude - a.longitude) * Math.PI) / 180;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(meters: number) {
  if (!Number.isFinite(meters) || meters < 0) return '';
  if (meters < 1000) return `${Math.max(1, Math.round(meters))} m away`;
  const km = meters / 1000;
  if (km < 10) return `${km.toFixed(1)} km away`;
  return `${Math.round(km)} km away`;
}
