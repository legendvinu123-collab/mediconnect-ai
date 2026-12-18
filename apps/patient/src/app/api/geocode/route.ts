import { NextResponse } from 'next/server';

const PLACEHOLDER_KEYS = new Set([
  '',
  'your-geoapify-server-api-key',
  'your-geoapify-api-key',
]);

function isValidGeoapifyKey(key: string | undefined): key is string {
  if (!key) return false;
  const trimmed = key.trim();
  return trimmed.length > 0 && !PLACEHOLDER_KEYS.has(trimmed);
}

export interface GeocodeResultItem {
  id: string;
  label: string;
  city: string | null;
  state: string | null;
  country: string | null;
  latitude: number;
  longitude: number;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q')?.trim() ?? '';

  const apiKey = process.env.GEOAPIFY_API_KEY;
  if (!isValidGeoapifyKey(apiKey)) {
    return NextResponse.json({
      configured: false,
      results: [] as GeocodeResultItem[],
    });
  }

  if (!query) {
    return NextResponse.json({
      configured: true,
      results: [] as GeocodeResultItem[],
    });
  }

  try {
    const url = new URL('https://api.geoapify.com/v1/geocode/search');
    url.searchParams.set('text', query);
    url.searchParams.set('limit', '5');
    url.searchParams.set('apiKey', apiKey);

    const res = await fetch(url.toString(), {
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      return NextResponse.json({
        configured: true,
        results: [] as GeocodeResultItem[],
        error: `Geocoding service returned status ${res.status}.`,
      });
    }

    const data = (await res.json()) as {
      features?: Array<{
        properties?: {
          place_id?: string;
          formatted?: string;
          city?: string;
          state?: string;
          country?: string;
          lat?: number;
          lon?: number;
        };
        geometry?: {
          coordinates?: [number, number];
        };
      }>;
    };

    const results: GeocodeResultItem[] = (data.features ?? [])
      .map((feature, index) => {
        const props = feature.properties ?? {};
        const lat =
          typeof props.lat === 'number'
            ? props.lat
            : feature.geometry?.coordinates?.[1];
        const lon =
          typeof props.lon === 'number'
            ? props.lon
            : feature.geometry?.coordinates?.[0];

        if (typeof lat !== 'number' || typeof lon !== 'number') {
          return null;
        }

        return {
          id: props.place_id ?? `geo-${index}`,
          label: props.formatted ?? query,
          city: props.city ?? null,
          state: props.state ?? null,
          country: props.country ?? null,
          latitude: lat,
          longitude: lon,
        };
      })
      .filter((item): item is GeocodeResultItem => item !== null);

    return NextResponse.json({
      configured: true,
      results,
    });
  } catch {
    return NextResponse.json({
      configured: true,
      results: [] as GeocodeResultItem[],
      error: 'Unable to reach geocoding service.',
    });
  }
}
