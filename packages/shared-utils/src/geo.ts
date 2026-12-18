// =============================================================================
// Geolocation & Google Maps Directions Helpers
// =============================================================================

const EARTH_RADIUS_KM = 6371;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Calculates great-circle distance in kilometers between two coordinates using Haversine.
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 10) / 10;
}

export function formatDistanceKm(km: number | null | undefined): string {
  if (km === null || km === undefined || Number.isNaN(km)) return '—';
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(1)} km`;
}

export interface DirectionsUrlInput {
  address?: string | null;
  clinicName?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

/**
 * Builds a Google Maps Directions URL using coordinates when available,
 * falling back to clinic name / address query.
 */
export function buildGoogleMapsDirectionsUrl(
  input: DirectionsUrlInput
): string {
  const baseUrl = 'https://www.google.com/maps/dir/?api=1';

  if (
    typeof input.latitude === 'number' &&
    typeof input.longitude === 'number' &&
    !Number.isNaN(input.latitude) &&
    !Number.isNaN(input.longitude)
  ) {
    return `${baseUrl}&destination=${encodeURIComponent(`${input.latitude},${input.longitude}`)}`;
  }

  const parts = [input.clinicName, input.address]
    .map((p) => p?.trim())
    .filter((p): p is string => Boolean(p));

  if (parts.length > 0) {
    return `${baseUrl}&destination=${encodeURIComponent(parts.join(', '))}`;
  }

  return 'https://www.google.com/maps';
}
