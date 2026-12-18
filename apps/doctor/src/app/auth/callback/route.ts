import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  createServerSupabaseClient,
  getDoctorApplicationByProfileId,
} from '@mediconnect/supabase';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');

  if (!code) {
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

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(error?.message ?? 'Unable to complete Google sign-in.')}`,
    );
  }

  const appResult = await getDoctorApplicationByProfileId(
    supabase,
    data.user.id,
  );

  if (appResult.data) {
    if (appResult.data.status === 'approved') {
      return NextResponse.redirect(`${origin}/dashboard`);
    }
    return NextResponse.redirect(`${origin}/verification-pending`);
  }

  return NextResponse.redirect(`${origin}/register`);
}
