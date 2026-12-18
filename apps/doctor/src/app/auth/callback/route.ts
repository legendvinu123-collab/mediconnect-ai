import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  createServerSupabaseClient,
  getDoctorApplicationByProfileId,
} from '@mediconnect/supabase';

type OtpType =
  | 'signup'
  | 'invite'
  | 'magiclink'
  | 'recovery'
  | 'email_change'
  | 'email';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as OtpType | null;
  const next = searchParams.get('next');

  if (!code && (!tokenHash || !type)) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent('Missing authorization code.')}`,
    );
  }

  const cookieStore = await cookies();
  const supabase = createServerSupabaseClient(cookieStore);

  if (!supabase) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent('Supabase is not configured.')}`,
    );
  }

  let userId: string | null = null;

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) {
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent(error?.message ?? 'Unable to complete authentication.')}`,
      );
    }
    userId = data.user.id;
  } else if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    if (error || !data.user) {
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent(error?.message ?? 'Unable to verify authentication token.')}`,
      );
    }
    userId = data.user.id;
  }

  if (type === 'recovery' || next === '/reset-password') {
    return NextResponse.redirect(`${origin}/reset-password`);
  }

  if (!userId) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent('Authentication failed.')}`,
    );
  }

  const appResult = await getDoctorApplicationByProfileId(supabase, userId);

  if (appResult.data) {
    if (appResult.data.status === 'approved') {
      return NextResponse.redirect(`${origin}/dashboard`);
    }
    return NextResponse.redirect(`${origin}/verification-pending`);
  }

  return NextResponse.redirect(`${origin}/register`);
}
