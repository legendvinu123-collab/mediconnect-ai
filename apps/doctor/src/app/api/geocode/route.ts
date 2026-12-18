import { NextResponse } from 'next/server';

export interface GeocodeResultItem {
  formatted: string;
  city: string | null;
  locality: string | null;
  latitude: number;
  longitude: number;
}

function isGeoapifyConfigured(apiKey: string | undefined): apiKey is string {
  if (!apiKey) return false;
  const trimmed = apiKey.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('your-') || trimmed.includes('placeholder')) {
    return false;
  }
  return true;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q')?.trim() ?? '';
  const apiKey = process.env.GEOAPIFY_API_KEY;

  if (!isGeoapifyConfigured(apiKey)) {
    return NextResponse.json({
      configured: false,
      results: [] as GeocodeResultItem[],
    });
  }

  if (!q) {
    return NextResponse.json({
      configured: true,
      results: [] as GeocodeResultItem[],
    });
  }

  try {
    const endpoint = `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(
      q,
    )}&limit=5&apiKey=${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json({
        configured: true,
        results: [] as GeocodeResultItem[],
        error: `Geoapify request failed (${res.status}).`,
      });
    }

    const payload = (await res.json()) as {
      features?: Array<{
        properties?: {
          formatted?: string;
          city?: string;
          town?: string;
          village?: string;
          suburb?: string;
          district?: string;
          lat?: number;
          lon?: number;
        };
      }>;
    };

    const results: GeocodeResultItem[] = (payload.features ?? [])
      .map((f) => {
        const p = f.properties;
        if (
          !p ||
          typeof p.lat !== 'number' ||
          typeof p.lon !== 'number' ||
          !Number.isFinite(p.lat) ||
          !Number.isFinite(p.lon)
        ) {
          return null;
        }
        return {
          formatted: p.formatted ?? `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`,
          city: p.city ?? p.town ?? p.village ?? null,
          locality: p.suburb ?? p.district ?? null,
          latitude: p.lat,
          longitude: p.lon,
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
      error: 'Unable to reach Geoapify geocoding service.',
    });
  }
}
