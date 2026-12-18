// =============================================================================
// Environment Validation Helpers (Public Config Only)
// =============================================================================

export interface PublicSupabaseConfig {
  url: string | null;
  anonKey: string | null;
  isConfigured: boolean;
  patientUrl: string;
  doctorUrl: string;
  adminUrl: string;
}

const PLACEHOLDER_PATTERNS = [
  'your-project-ref',
  'your-supabase-anon-key',
  'placeholder',
  'example.supabase.co',
  'changeme',
];

function isPlaceholderValue(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  return PLACEHOLDER_PATTERNS.some((pattern) => lower.includes(pattern));
}

function isValidHttpUrl(value: string | undefined): boolean {
  if (!value || isPlaceholderValue(value)) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Returns true when both NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
 * are present and do not contain placeholder values.
 */
export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return isValidHttpUrl(url) && !isPlaceholderValue(anonKey);
}

/**
 * Safely reads public environment configuration for client and server components.
 * Never accesses or exposes SUPABASE_SERVICE_ROLE_KEY.
 */
export function getPublicSupabaseConfig(): PublicSupabaseConfig {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const rawAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const configured = isValidHttpUrl(rawUrl) && !isPlaceholderValue(rawAnonKey);

  return {
    url: configured && rawUrl ? rawUrl : null,
    anonKey: configured && rawAnonKey ? rawAnonKey : null,
    isConfigured: configured,
    patientUrl:
      process.env.NEXT_PUBLIC_PATIENT_URL?.trim() || 'http://localhost:3000',
    doctorUrl:
      process.env.NEXT_PUBLIC_DOCTOR_URL?.trim() || 'http://localhost:3001',
    adminUrl:
      process.env.NEXT_PUBLIC_ADMIN_URL?.trim() || 'http://localhost:3002',
  };
}
