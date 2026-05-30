/**
 * ARC Middleware — Supabase SSR session refresh + auth wall.
 *
 * Uses @supabase/ssr to read and refresh the Supabase session cookie on every
 * request, keeping the JWT fresh without requiring a full page reload.
 * Also enforces authentication on all protected pages using either:
 *   1. A valid Supabase session (production auth), OR
 *   2. A `arc_auth=1` cookie (set by login/signup fallback in demo mode)
 *
 * Docs: https://supabase.com/docs/guides/auth/server-side/nextjs
 */
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// Routes that never require authentication
const PUBLIC_PATHS = [
  '/',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/api/auth',
  '/_next',
  '/favicon.ico',
];

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          request.cookies.set({ name, value, ...options });
          response = NextResponse.next({ request: { headers: request.headers } });
          response.cookies.set({ name, value, ...options });
        },
        remove(name: string, options: CookieOptions) {
          request.cookies.set({ name, value: '', ...options });
          response = NextResponse.next({ request: { headers: request.headers } });
          response.cookies.set({ name, value: '', ...options });
        },
      },
    },
  );

  // Refresh the Supabase session — keeps the JWT access token fresh.
  await supabase.auth.getSession();

  const { pathname } = request.nextUrl;

  // Always allow public paths through without auth check
  if (PUBLIC_PATHS.some(p => pathname === p || pathname.startsWith(p + '/'))) {
    return response;
  }

  // Let all /api/* routes through — route handlers call getUser() themselves
  if (pathname.startsWith('/api/')) {
    return response;
  }

  // Page routes: verify auth via Supabase session OR arc_auth demo cookie
  // ⚠️ Demo-mode bypass is DISABLED in production — only Supabase session works.
  if (process.env.NODE_ENV !== 'production') {
    const arcAuthCookie = request.cookies.get('arc_auth')?.value;
    if (arcAuthCookie === '1') {
      // Demo-mode auth cookie is present — allow through (dev/preview only)
      return response;
    }
  }

  const { data: { session } } = await supabase.auth.getSession();
  if (session) {
    // Real Supabase session — allow through
    return response;
  }

  // No auth found — redirect to login, preserving the original destination
  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = '/login';
  loginUrl.searchParams.set('redirect', pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
