import { NextResponse } from 'next/server';

const PLACEHOLDER_KEYS = new Set([
  '',
  'your-geoapify-server-api-key',
  'your-geoapify-api-key',
]);

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const MAX_QUERY_LENGTH = 200;

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() || 'unknown';
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

async function checkRateLimit(
  ip: string,
): Promise<{ allowed: boolean; retryAfterSec: number; mode: 'redis' | 'memory' }> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (
    redisUrl &&
    redisToken &&
    !redisUrl.includes('your-upstash-redis-instance') &&
    !redisToken.includes('your-upstash-redis-rest-token')
  ) {
    try {
      const windowBucket = Math.floor(Date.now() / RATE_LIMIT_WINDOW_MS);
      const key = `ratelimit:geocode:doctor:${ip}:${windowBucket}`;
      const res = await fetch(`${redisUrl.replace(/\/$/, '')}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${redisToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', key],
          ['EXPIRE', key, Math.ceil(RATE_LIMIT_WINDOW_MS / 1000)],
        ]),
        cache: 'no-store',
      });
      if (res.ok) {
        const data = (await res.json()) as Array<{ result?: number }>;
        const count = Number(data?.[0]?.result ?? 0);
        if (count > RATE_LIMIT_MAX_REQUESTS) {
          return {
            allowed: false,
            retryAfterSec: Math.ceil(RATE_LIMIT_WINDOW_MS / 1000),
            mode: 'redis',
          };
        }
        return { allowed: true, retryAfterSec: 0, mode: 'redis' };
      }
    } catch {
      // Fall back to per-instance memory limiter if Redis is unreachable
    }
  }

  const now = Date.now();
  const existing = rateLimitStore.get(ip);

  if (!existing || now >= existing.resetAt) {
    rateLimitStore.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0, mode: 'memory' };
  }

  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      mode: 'memory',
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0, mode: 'memory' };
}

function isValidGeoapifyKey(key: string | undefined): key is string {
  if (!key) return false;
  const trimmed = key.trim();
  return trimmed.length > 0 && !PLACEHOLDER_KEYS.has(trimmed);
}

export interface GeocodeResultItem {
  id: string;
  label: string;
  formatted: string;
  city: string | null;
  locality: string | null;
  state: string | null;
  country: string | null;
  latitude: number;
  longitude: number;
}

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const limit = await checkRateLimit(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        configured: true,
        results: [] as GeocodeResultItem[],
        error: 'Rate limit exceeded. Please try again shortly.',
      },
      {
        status: 429,
        headers: { 'Retry-After': String(limit.retryAfterSec) },
      },
    );
  }

  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q')?.trim() ?? '';

  if (query.length > MAX_QUERY_LENGTH) {
    return NextResponse.json(
      {
        configured: true,
        results: [] as GeocodeResultItem[],
        error: `Query exceeds maximum length of ${MAX_QUERY_LENGTH} characters.`,
      },
      { status: 400 },
    );
  }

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
          suburb?: string;
          district?: string;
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

        const formatted = props.formatted ?? query;
        return {
          id: props.place_id ?? `geo-${index}`,
          label: formatted,
          formatted,
          city: props.city ?? null,
          locality: props.suburb ?? props.district ?? null,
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
