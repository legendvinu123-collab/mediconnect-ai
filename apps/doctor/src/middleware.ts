import { NextResponse, type NextRequest } from 'next/server';
import { isSupabaseConfigured } from '@mediconnect/shared-utils';
import { createServerSupabaseClient } from '@mediconnect/supabase';

function isProtectedPath(pathname: string): boolean {
  return (
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/verification-pending')
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!isProtectedPath(pathname)) {
    return NextResponse.next();
  }

  // Fail closed when Supabase is not configured
  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(
      new URL('/login?error=auth_unavailable', request.url),
    );
  }

  const response = NextResponse.next({ request });

  const supabase = createServerSupabaseClient({
    getAll() {
      return request.cookies.getAll();
    },
    set(name, value, options) {
      request.cookies.set(name, value);
      response.cookies.set(name, value, options as Record<string, unknown>);
    },
  });

  if (!supabase) {
    return NextResponse.redirect(
      new URL('/login?error=auth_unavailable', request.url),
    );
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle<{ role: string }>();

  // Fail closed on missing profile, query error, or wrong role
  if (profileError || !profile || profile.role !== 'doctor') {
    return NextResponse.redirect(
      new URL('/login?error=unauthorized_role', request.url),
    );
  }

  return response;
}

export const config = {
  matcher: ['/dashboard/:path*', '/verification-pending/:path*'],
};
