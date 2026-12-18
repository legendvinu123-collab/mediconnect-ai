import { NextResponse } from 'next/server';

const PLACEHOLDER_KEYS = new Set([
  '',
  'your-google-places-server-key',
  'your-google-maps-browser-key',
]);

function isValidPlacesKey(key: string | undefined): key is string {
  if (!key) return false;
  const trimmed = key.trim();
  return trimmed.length > 0 && !PLACEHOLDER_KEYS.has(trimmed);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('query')?.trim() ?? '';
  const placeId = searchParams.get('placeId')?.trim() ?? '';

  const apiKey = process.env.GOOGLE_PLACES_API_KEY;

  if (!isValidPlacesKey(apiKey)) {
    return NextResponse.json({
      configured: false,
      place: null,
    });
  }

  if (!placeId && !query) {
    return NextResponse.json(
      { configured: true, place: null, error: 'Missing query or placeId.' },
      { status: 400 }
    );
  }

  try {
    let resolvedPlaceId = placeId;

    if (!resolvedPlaceId && query) {
      const searchUrl = new URL(
        'https://maps.googleapis.com/maps/api/place/textsearch/json'
      );
      searchUrl.searchParams.set('query', query);
      searchUrl.searchParams.set('key', apiKey);

      const searchRes = await fetch(searchUrl.toString(), {
        next: { revalidate: 3600 },
      });
      const searchJson = (await searchRes.json()) as {
        status?: string;
        results?: Array<{ place_id?: string }>;
      };

      resolvedPlaceId = searchJson.results?.[0]?.place_id ?? '';
      if (!resolvedPlaceId) {
        return NextResponse.json({
          configured: true,
          place: null,
        });
      }
    }

    const detailsUrl = new URL(
      'https://maps.googleapis.com/maps/api/place/details/json'
    );
    detailsUrl.searchParams.set('place_id', resolvedPlaceId);
    detailsUrl.searchParams.set(
      'fields',
      'place_id,name,formatted_address,geometry,rating,user_ratings_total,url'
    );
    detailsUrl.searchParams.set('key', apiKey);

    const detailsRes = await fetch(detailsUrl.toString(), {
      next: { revalidate: 3600 },
    });
    const detailsJson = (await detailsRes.json()) as {
      status?: string;
      result?: {
        place_id?: string;
        name?: string;
        formatted_address?: string;
        geometry?: { location?: { lat?: number; lng?: number } };
        rating?: number;
        user_ratings_total?: number;
        url?: string;
      };
    };

    const result = detailsJson.result;
    if (!result) {
      return NextResponse.json({
        configured: true,
        place: null,
      });
    }

    return NextResponse.json({
      configured: true,
      place: {
        placeId: result.place_id ?? resolvedPlaceId,
        name: result.name ?? null,
        formattedAddress: result.formatted_address ?? null,
        latitude: result.geometry?.location?.lat ?? null,
        longitude: result.geometry?.location?.lng ?? null,
        rating: typeof result.rating === 'number' ? result.rating : null,
        userRatingsTotal:
          typeof result.user_ratings_total === 'number'
            ? result.user_ratings_total
            : null,
        googleMapsUrl: result.url ?? null,
        attribution: 'Clinic rating & location data via Google Places',
      },
    });
  } catch {
    return NextResponse.json(
      { configured: true, place: null, error: 'Failed to fetch clinic details.' },
      { status: 502 }
    );
  }
}
