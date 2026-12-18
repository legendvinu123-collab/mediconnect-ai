import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import type { Profile } from '@mediconnect/shared-types';
import { isSupabaseConfigured } from '@mediconnect/shared-utils';
import { createServerSupabaseClient } from '@mediconnect/supabase';
import { isAuthorizedSuperAdmin } from '@/lib/admin-auth';

type EmailOtpType =
  | 'signup'
  | 'invite'
  | 'magiclink'
  | 'recovery'
  | 'email_change'
  | 'email';

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const tokenHash = requestUrl.searchParams.get('token_hash');
  const type = requestUrl.searchParams.get('type') as EmailOtpType | null;
  const next = requestUrl.searchParams.get('next');

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(
      new URL('/login?error=supabase_unconfigured', requestUrl.origin),
    );
  }

  if (!code && (!tokenHash || !type)) {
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

  let authUser: { id: string; email?: string | null } | null = null;

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) {
      return NextResponse.redirect(
        new URL('/login?error=oauth_exchange_failed', requestUrl.origin),
      );
    }
    authUser = data.user;
  } else if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    if (error || !data.user) {
      return NextResponse.redirect(
        new URL('/login?error=otp_verification_failed', requestUrl.origin),
      );
    }
    authUser = data.user;
  }

  if (!authUser) {
    return NextResponse.redirect(
      new URL('/login?error=auth_failed', requestUrl.origin),
    );
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle<Profile>();

  const effectiveEmail = authUser.email ?? profile?.email ?? null;
  if (!profile || !isAuthorizedSuperAdmin(effectiveEmail, profile.role)) {
    await supabase.auth.signOut();
    return NextResponse.redirect(
      new URL('/access-denied', requestUrl.origin),
    );
  }

  const destination =
    type === 'recovery' || next === '/reset-password'
      ? '/reset-password'
      : '/dashboard';

  return NextResponse.redirect(new URL(destination, requestUrl.origin));
}
