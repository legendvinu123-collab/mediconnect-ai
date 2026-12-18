import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getPublicSupabaseConfig } from '@mediconnect/shared-utils';

export interface CookieItem {
  name: string;
  value: string;
}

export interface CookieStoreLike {
  getAll(): CookieItem[];
  set?(name: string, value: string, options?: Record<string, unknown>): void;
}

/**
 * Creates a server/SSR Supabase client bound to a Next.js cookies() store.
 * Returns null gracefully when Supabase env vars are missing or placeholders.
 */
export function createServerSupabaseClient(
  cookieStore: CookieStoreLike
): SupabaseClient | null {
  const { url, anonKey, isConfigured } = getPublicSupabaseConfig();
  if (!isConfigured || !url || !anonKey) {
    return null;
  }

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(
        cookiesToSet: Array<{
          name: string;
          value: string;
          options?: Record<string, unknown>;
        }>
      ) {
        if (!cookieStore.set) return;
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options as Record<string, unknown>);
          }
        } catch {
          // Server Components cannot mutate cookies during render; middleware handles refresh.
        }
      },
    },
  });
}
