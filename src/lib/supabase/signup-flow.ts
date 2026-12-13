import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

export const signupSessionCookie = 'code-labs-signup-session';

export const authFlowCookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NEXT_PUBLIC_APP_URL?.startsWith('https://') ?? process.env.NODE_ENV === 'production',
  path: '/',
} as const;

export async function getSignupState(client: SupabaseClient, sessionId: unknown) {
  if (typeof sessionId !== 'string' || !sessionId) return null;
  const marker = (await cookies()).get(signupSessionCookie)?.value;
  if (marker === sessionId) return { googleName: null };
  if (marker !== `google:${sessionId}`) return null;

  const { data, error } = await client.auth.getUser();
  if (error) return { googleName: null };
  const identity = data.user?.identities?.find(({ provider }) => provider === 'google');
  const { name, full_name } = identity?.identity_data ?? {};
  for (const value of [name, full_name]) {
    if (typeof value !== 'string') continue;
    const trimmed = value.trim();
    if (trimmed && trimmed.length <= 100) return { googleName: trimmed };
  }
  return { googleName: null };
}

export async function markSignupSession(sessionId: unknown, method: 'email' | 'google' = 'email') {
  if (typeof sessionId !== 'string' || !sessionId) return false;

  // This cookie tracks the form step. Supabase still verifies the account.
  const marker = method === 'google' ? `google:${sessionId}` : sessionId;
  (await cookies()).set(signupSessionCookie, marker, { ...authFlowCookieOptions, maxAge: 60 * 60 });
  return true;
}
