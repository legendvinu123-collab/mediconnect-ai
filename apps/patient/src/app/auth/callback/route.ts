import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  getPatientByProfileId,
  getProfileById,
  upsertPatientProfile,
  upsertProfile,
} from '@mediconnect/supabase';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type');
  const nextParam = searchParams.get('next') ?? '/dashboard';
  const safeNext =
    nextParam.startsWith('/') && !nextParam.startsWith('//')
      ? nextParam
      : '/dashboard';

  const cookieStore = await cookies();
  const supabase = createServerSupabaseClient(cookieStore);

  if (!supabase) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent('Supabase is not configured in this environment.')}`
    );
  }

  let user: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null =
    null;

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) {
      const message = error?.message ?? 'Unable to complete sign-in.';
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent(message)}`
      );
    }
    user = data.user;
  } else if (tokenHash && type) {
    type OtpType = 'signup' | 'invite' | 'magiclink' | 'recovery' | 'email_change' | 'email';
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type as OtpType,
    });
    if (error || !data.user) {
      const message = error?.message ?? 'Invalid or expired verification link.';
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent(message)}`
      );
    }
    user = data.user;
  } else {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent('Missing authorization code or verification token.')}`
    );
  }

  if (type === 'recovery' || safeNext === '/reset-password') {
    return NextResponse.redirect(`${origin}/reset-password`);
  }

  const email = user.email ?? '';
  const fullName =
    (user.user_metadata?.full_name as string | undefined) ??
    (user.user_metadata?.name as string | undefined) ??
    (email ? email.split('@')[0] : 'Patient');

  const profileRes = await getProfileById(supabase, user.id);
  if (!profileRes.data && email) {
    await upsertProfile(supabase, {
      id: user.id,
      email,
      full_name: fullName ?? 'Patient',
      role: 'patient',
    });
  }

  const patientRes = await getPatientByProfileId(supabase, user.id);
  if (!patientRes.data) {
    await upsertPatientProfile(supabase, {
      profile_id: user.id,
    });
  }

  return NextResponse.redirect(`${origin}${safeNext}`);
}
