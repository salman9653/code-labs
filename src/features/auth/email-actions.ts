import 'server-only';

import { cookies } from 'next/headers';
import { authPath, returnCookie, safeReturn } from '@/lib/auth-return';
import { createClient } from '@/lib/supabase/server';
import { authOrigin, rememberReturn, signOut } from './actions';
import { hasRecoverySession } from './recovery-session';

async function requestAuthEmail(form: FormData, kind: 'recovery' | 'confirmation') {
  const email = String(form.get('email') ?? '').trim();
  const next = safeReturn(form.get('next'));
  const path = kind === 'recovery' ? '/forgot-password' : '/resend-confirmation';
  if (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return authPath(path, next, 'invalid_email');
  }
  await rememberReturn(next);
  const client = await createClient();
  const callback = `${authOrigin()}/auth/callback`;
  if (kind === 'recovery') await client.auth.resetPasswordForEmail(email, { redirectTo: callback });
  else await client.auth.resend({ type: 'signup', email, options: { emailRedirectTo: callback } });
  // Same result for unknown addresses, existing accounts and provider rate limits.
  return authPath(path, next, 'sent');
}

export async function requestPasswordReset(form: FormData) {
  return requestAuthEmail(form, 'recovery');
}

export async function resendConfirmation(form: FormData) {
  return requestAuthEmail(form, 'confirmation');
}

export async function updateRecoveredPassword(form: FormData) {
  const client = await createClient();
  const { data, error } = await client.auth.getClaims();
  if (error || !data?.claims.sub || !(await hasRecoverySession(data.claims.session_id))) {
    return '/forgot-password?message=expired';
  }
  const next = safeReturn((await cookies()).get(returnCookie)?.value);
  const password = String(form.get('password') ?? '');
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) return '/reset-password?message=invalid';
  if (password !== form.get('confirmation')) return '/reset-password?message=mismatch';
  const result = await client.auth.updateUser({ password });
  if (result.error) return '/reset-password?message=failed';
  await signOut();
  return authPath('/login', next, 'password_updated');
}
