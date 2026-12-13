import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { authPath, returnCookie, safeReturn } from '@/lib/auth-return';
import { createClient } from '@/lib/supabase/server';
import { markSignupSession } from '@/lib/supabase/signup-flow';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const store = await cookies();
  const next = safeReturn(store.get(returnCookie)?.value);
  const redirectTo = (path: string) => new NextResponse(null, {
    status: 307,
    headers: { 'Cache-Control': 'no-store', Location: path },
  });
  const failed = () => redirectTo(authPath('/login', next, 'callback_failed'));
  if (!code) return failed();

  const client = await createClient();
  const { data, error } = await client.auth.exchangeCodeForSession(code);
  if (error || !data.session) return failed();

  const { data: verified, error: claimsError } = await client.auth.getClaims(data.session.access_token);
  if (claimsError || !verified?.claims.sub) return failed();

  // Both Google buttons use this callback. Route by profile state after sign-in.
  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('id')
    .eq('id', verified.claims.sub)
    .maybeSingle();
  if (profileError) return failed();
  if (profile || next === '/signup/school' || next?.startsWith('/invite/')) {
    store.delete(returnCookie);
    return redirectTo(next ?? '/dashboard');
  }

  if (!(await markSignupSession(verified.claims.session_id, url.searchParams.has('type') ? 'email' : 'google'))) return failed();
  return redirectTo(authPath('/signup', next));
}
