import { NextResponse, type NextRequest } from 'next/server';
import { isSupabaseConfigured } from '@mediconnect/shared-utils';
import { createServerSupabaseClient } from '@mediconnect/supabase';
import { isAuthorizedSuperAdmin } from '@/lib/admin-auth';

function isProtectedPath(pathname: string): boolean {
  return (
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/applications') ||
    pathname.startsWith('/api/admin')
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Never allow public admin registration routes
  if (pathname === '/register' || pathname === '/signup') {
    return NextResponse.redirect(new URL('/access-denied', request.url));
  }

  if (!isProtectedPath(pathname)) {
    return NextResponse.next();
  }

  const isApiRoute = pathname.startsWith('/api/admin');

  // When Supabase is not configured, block /api/admin/* with 401 JSON
  // and allow UI pages to render their clearly labeled Demonstration Data mode.
  if (!isSupabaseConfigured()) {
    if (isApiRoute) {
      return NextResponse.json(
        { error: 'Supabase is not configured.' },
        { status: 401 },
      );
    }
    return NextResponse.next();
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
    if (isApiRoute) {
      return NextResponse.json(
        { error: 'Supabase is not configured.' },
        { status: 401 },
      );
    }
    return NextResponse.next();
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    if (isApiRoute) {
      return NextResponse.json(
        { error: 'Authentication required.' },
        { status: 401 },
      );
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, email')
    .eq('id', user.id)
    .maybeSingle<{ role: string; email: string }>();

  const effectiveEmail = user.email ?? profile?.email ?? null;
  if (!profile || !isAuthorizedSuperAdmin(effectiveEmail, profile.role)) {
    if (isApiRoute) {
      return NextResponse.json(
        { error: 'Forbidden. Authorized Super Admin access required.' },
        { status: 403 },
      );
    }
    return NextResponse.redirect(new URL('/access-denied', request.url));
  }

  return response;
}

export const config = {
  matcher: [
    '/register',
    '/signup',
    '/dashboard/:path*',
    '/applications/:path*',
    '/api/admin/:path*',
  ],
};
