import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { authPath, safeReturn } from '@/lib/auth-return';

const publicAuthRoutes = ['/login', '/signup'];
const privateRoutes = ['/dashboard', '/checkout', '/account'];
const sessionCacheHeaders = ['cache-control', 'expires', 'pragma'];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll() { return request.cookies.getAll(); },
      setAll(values, headers) {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });
  const { data, error } = await supabase.auth.getClaims();
  const accountId = error ? undefined : data?.claims.sub;
  const { pathname } = request.nextUrl;
  const isPrivate = privateRoutes.some((path) => pathname === path || pathname.startsWith(path + '/'));
  const isPublicAuth = publicAuthRoutes.includes(pathname);

  if (pathname === '/' || isPrivate || isPublicAuth) response.headers.set('Cache-Control', 'private, no-store');

  const isNavigation = request.method === 'GET' || request.method === 'HEAD';
  function redirectTo(path: string) {
    const redirect = NextResponse.redirect(new URL(path, request.url), isNavigation ? 307 : 303);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    for (const name of sessionCacheHeaders) {
      const value = response.headers.get(name);
      if (value !== null) redirect.headers.set(name, value);
    }
    return redirect;
  }

  if (isPrivate && !accountId) return redirectTo(authPath('/login', pathname));
  if (!isNavigation || !isPublicAuth || !accountId) return response;
  const next = safeReturn(request.nextUrl.searchParams.get('next'));
  if (pathname === '/login') return redirectTo(next ?? '/dashboard');

  // A Supabase session can be created before signup's profile form is complete.
  const { data: profile } = await supabase.from('profiles').select('id').eq('id', accountId).maybeSingle();
  if (profile) return redirectTo(next ?? '/dashboard');

  return response;
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2?)$).*)'] };
