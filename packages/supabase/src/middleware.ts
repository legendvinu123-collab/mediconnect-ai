import { createServerClient } from '@supabase/ssr';
import { getPublicSupabaseConfig } from '@mediconnect/shared-utils';
import type { CookieItem } from './server';

export interface MiddlewareRequestLike {
  cookies: {
    getAll(): CookieItem[];
    set(name: string, value: string): void;
  };
}

export interface MiddlewareResponseLike {
  cookies: {
    set(name: string, value: string, options?: Record<string, unknown>): void;
  };
}

/**
 * Refreshes the Supabase auth session inside Next.js middleware.
 * Safely passes through when Supabase env vars are not configured.
 */
export async function updateSupabaseSession<TResponse extends MiddlewareResponseLike>(
  request: MiddlewareRequestLike,
  createResponse: () => TResponse
): Promise<TResponse> {
  const response = createResponse();
  const { url, anonKey, isConfigured } = getPublicSupabaseConfig();

  if (!isConfigured || !url || !anonKey) {
    return response;
  }

  let currentResponse = response;

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: Array<{
          name: string;
          value: string;
          options?: Record<string, unknown>;
        }>
      ) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        currentResponse = createResponse();
        for (const { name, value, options } of cookiesToSet) {
          currentResponse.cookies.set(
            name,
            value,
            options as Record<string, unknown>
          );
        }
      },
    },
  });

  await supabase.auth.getUser();
  return currentResponse;
}
