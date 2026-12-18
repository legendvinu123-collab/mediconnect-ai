import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import type { Profile } from '@mediconnect/shared-types';
import { isSupabaseConfigured } from '@mediconnect/shared-utils';
import { createServerSupabaseClient } from '@mediconnect/supabase';
import { isAuthorizedSuperAdmin } from '@/lib/admin-auth';

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(
      new URL('/login?error=supabase_unconfigured', requestUrl.origin),
    );
  }

  if (!code) {
    return NextResponse.redirect(
      new URL('/login?error=missing_oauth_code', requestUrl.origin),
    );
  }

  const cookieStore = await cookies();
  const supabase = createServerSupabaseClient(cookieStore);
  if (!supabase) {
    return NextResponse.redirect(
      new URL('/login?error=supabase_unconfigured', requestUrl.origin),
    );
  }

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    return NextResponse.redirect(
      new URL('/login?error=oauth_exchange_failed', requestUrl.origin),
    );
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', data.user.id)
    .maybeSingle<Profile>();

  const effectiveEmail = data.user.email ?? profile?.email ?? null;
  if (!profile || !isAuthorizedSuperAdmin(effectiveEmail, profile.role)) {
    await supabase.auth.signOut();
    return NextResponse.redirect(
      new URL('/access-denied', requestUrl.origin),
    );
  }

  return NextResponse.redirect(new URL('/dashboard', requestUrl.origin));
}
