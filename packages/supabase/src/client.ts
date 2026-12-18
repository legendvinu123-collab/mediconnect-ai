import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getPublicSupabaseConfig } from '@mediconnect/shared-utils';

export const SUPABASE_NOT_CONFIGURED_ERROR =
  'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local to enable live authentication and database features.';

let browserClient: SupabaseClient | null = null;

/**
 * Creates or returns a singleton browser Supabase client using public env vars.
 * Returns null gracefully when Supabase env vars are missing or placeholders.
 */
export function createBrowserSupabaseClient(): SupabaseClient | null {
  const { url, anonKey, isConfigured } = getPublicSupabaseConfig();
  if (!isConfigured || !url || !anonKey) {
    return null;
  }

  if (typeof window !== 'undefined' && browserClient) {
    return browserClient;
  }

  const client = createBrowserClient(url, anonKey);
  if (typeof window !== 'undefined') {
    browserClient = client;
  }
  return client;
}
