import { cookies } from 'next/headers';
import type { Profile } from '@mediconnect/shared-types';
import { isSupabaseConfigured } from '@mediconnect/shared-utils';
import {
  createServerSupabaseClient,
  isSuperAdminRole,
} from '@mediconnect/supabase';

type ServerSupabaseClient = NonNullable<
  ReturnType<typeof createServerSupabaseClient>
>;

export type AdminSessionVerification =
  | {
      status: 'authorized';
      user: { id: string; email: string };
      profile: Profile;
      client: ServerSupabaseClient;
    }
  | {
      status: 'unconfigured';
      user: null;
      profile: null;
      reason: string;
    }
  | {
      status: 'unauthenticated';
      user: null;
      profile: null;
      reason: string;
    }
  | {
      status: 'forbidden';
      user: { id: string; email: string | null } | null;
      profile: Profile | null;
      reason: string;
    };

/**
 * Server-only helper to read the single authorized Super Admin email.
 * Never exposed via NEXT_PUBLIC_* environment variables.
 */
export function getAuthorizedAdminEmail(): string | null {
  const raw = process.env.AUTHORIZED_ADMIN_EMAIL?.trim().toLowerCase();
  if (!raw || !raw.includes('@')) {
    return null;
  }
  return raw;
}

/**
 * Verifies both the exact authorized email and the `super_admin` role.
 * Fails closed when AUTHORIZED_ADMIN_EMAIL is missing.
 */
export function isAuthorizedSuperAdmin(
  email?: string | null,
  role?: string | null,
): boolean {
  const authorizedEmail = getAuthorizedAdminEmail();
  if (!authorizedEmail || !email) {
    return false;
  }
  return (
    isSuperAdminRole(role) &&
    email.trim().toLowerCase() === authorizedEmail
  );
}

/**
 * Verifies the current request's Supabase session on the server and enforces
 * both `AUTHORIZED_ADMIN_EMAIL` and `profiles.role === 'super_admin'`.
 */
export async function verifyAdminServerSession(): Promise<AdminSessionVerification> {
  if (!isSupabaseConfigured()) {
    return {
      status: 'unconfigured',
      user: null,
      profile: null,
      reason: 'Supabase environment variables are not configured.',
    };
  }

  const authorizedEmail = getAuthorizedAdminEmail();
  if (!authorizedEmail) {
    return {
      status: 'forbidden',
      user: null,
      profile: null,
      reason: 'Server AUTHORIZED_ADMIN_EMAIL is not configured.',
    };
  }

  const cookieStore = await cookies();
  const client = createServerSupabaseClient(cookieStore);
  if (!client) {
    return {
      status: 'unconfigured',
      user: null,
      profile: null,
      reason: 'Unable to initialize Supabase server client.',
    };
  }

  const {
    data: { user },
    error: userError,
  } = await client.auth.getUser();

  if (userError || !user) {
    return {
      status: 'unauthenticated',
      user: null,
      profile: null,
      reason: 'Administrator authentication is required.',
    };
  }

  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle<Profile>();

  const effectiveEmail = user.email ?? profile?.email ?? null;

  if (
    profileError ||
    !profile ||
    !isAuthorizedSuperAdmin(effectiveEmail, profile.role)
  ) {
    return {
      status: 'forbidden',
      user: { id: user.id, email: effectiveEmail },
      profile: profile ?? null,
      reason: 'Access denied. Account does not hold authorized Super Admin privileges.',
    };
  }

  return {
    status: 'authorized',
    user: { id: user.id, email: effectiveEmail ?? authorizedEmail },
    profile,
    client,
  };
}
