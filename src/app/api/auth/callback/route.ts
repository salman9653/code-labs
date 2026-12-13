import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { authPath, returnCookie, safeReturn } from '@/lib/auth-return';
import { createClient } from '@/lib/supabase/server';
import { markSignupSession } from '@/lib/supabase/signup-flow';
import { postSignInDestination } from '@/features/auth/access';
import { markRecoverySession } from '@/features/auth/recovery-session';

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
  const flowId = url.searchParams.get('sb_flow_id');
  const { data, error } = await client.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
  if (error || !data.session) return failed();

  const { data: verified, error: claimsError } = await client.auth.getClaims(data.session.access_token);
  if (claimsError || !verified?.claims.sub) return failed();

  // The PKCE exchange returns this discriminator even when the SDK's public type omits it.
  if ('redirectType' in data && data.redirectType === 'recovery') {
    return (await markRecoverySession(verified.claims.session_id))
      ? redirectTo('/reset-password')
      : redirectTo('/forgot-password?message=expired');
  }

  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('id')
    .eq('id', verified.claims.sub)
    .maybeSingle();
  if (profileError) return failed();
  if (profile || next === '/signup/school' || next?.startsWith('/invite/')) {
    store.delete(returnCookie);
    return redirectTo(await postSignInDestination(client, next));
  }

  const method = data.user?.app_metadata.provider === 'google' ? 'google' : 'email';
  if (!(await markSignupSession(verified.claims.session_id, method))) return failed();
  return redirectTo(authPath('/signup', next));
}
