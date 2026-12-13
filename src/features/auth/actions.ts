import 'server-only';

import { cookies } from 'next/headers';
import { normalizePhoneNumber } from '@/lib/phone-number';
import { createClient } from '@/lib/supabase/server';
import { authFlowCookieOptions, getSignupState, markSignupSession, signupSessionCookie } from '@/lib/supabase/signup-flow';
import { authPath, returnCookie, safeReturn } from '@/lib/auth-return';
import { postSignInDestination } from './access';
import { recoverySessionCookie } from './recovery-session';

export function authOrigin() {
  const url = process.env.NEXT_PUBLIC_APP_URL;
  if (!url) throw new Error('NEXT_PUBLIC_APP_URL is not configured');
  return url.replace(/\/$/, '');
}

export async function rememberReturn(next?: string) {
  const store = await cookies();
  if (next) store.set(returnCookie, next, { ...authFlowCookieOptions, maxAge: 60 * 60 });
  else store.delete(returnCookie);
}

export async function signUp(data: FormData) {
  const next = safeReturn(data.get('next'));
  const page = next === '/signup/school' ? '/signup/school' : '/signup';
  const email = String(data.get('email') || '').trim();
  const password = String(data.get('password') || '');
  if (!email || password.length < 8) return authPath(page, next, 'invalid');
  await rememberReturn(next);
  const client = await createClient();
  const { data: result, error } = await client.auth.signUp({
    email, password, options: { emailRedirectTo: `${authOrigin()}/auth/callback` },
  });
  if (error) return authPath(page, next, 'signup_failed');
  if (!result.session) return authPath(page, next, 'no_session');
  if (next === '/signup/school' || next?.startsWith('/invite/')) return next;
  const { data: verified } = await client.auth.getClaims(result.session.access_token);
  if (!(await markSignupSession(verified?.claims.session_id))) return authPath(page, next, 'no_session');
  return authPath('/signup', next);
}

export async function resumeSignup(form: FormData) {
  const client = await createClient();
  const { data: verified } = await client.auth.getClaims();
  if (!verified?.claims.sub || !(await markSignupSession(verified.claims.session_id))) return '/login';
  const next = safeReturn(form.get('next')) ?? safeReturn((await cookies()).get(returnCookie)?.value);
  await rememberReturn(next);
  return authPath('/signup', next);
}

export async function login(data: FormData) {
  const next = safeReturn(data.get('next'));
  const client = await createClient();
  const { error } = await client.auth.signInWithPassword({ email: String(data.get('email') || '').trim(), password: String(data.get('password') || '') });
  if (error?.code === 'email_not_confirmed') return authPath('/login', next, 'email_unconfirmed');
  if (error) return authPath('/login', next, 'login_failed');
  await rememberReturn(next);
  return postSignInDestination(client, next);
}

export async function googleSignIn(form: FormData) {
  const mode = form.get('mode') === 'signup' ? 'signup' : 'login';
  const next = safeReturn(form.get('next'));
  await rememberReturn(next);
  const client = await createClient();
  const { data, error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${authOrigin()}/auth/callback` } });
  if (error || !data.url) return authPath(next === '/signup/school' ? next : mode === 'signup' ? '/signup' : '/login', next, 'google_failed');
  return data.url;
}

export async function signOut() {
  const client = await createClient();
  await client.auth.signOut();
  const store = await cookies();
  store.delete(signupSessionCookie);
  store.delete(returnCookie);
  store.delete(recoverySessionCookie);
  return '/login';
}

export async function completeProfile(data: FormData) {
  const store = await cookies();
  const next = safeReturn(data.get('next')) ?? safeReturn(store.get(returnCookie)?.value);
  const client = await createClient();
  const { data: verified, error } = await client.auth.getClaims();
  const id = verified?.claims?.sub;
  if (error || !id) return '/login';
  const signup = await getSignupState(client, verified.claims.session_id);
  if (!signup) return authPath('/signup', next);
  const role = String(data.get('role') || '');
  const displayName = signup.googleName ?? String(data.get('display_name') || '').trim();
  if (role !== 'parent') {
    return authPath('/signup', next, 'profile_invalid');
  }
  const onboardingError = (message: string) => authPath('/signup', next, message);
  if (!displayName || displayName.length > 100) return onboardingError('profile_invalid');

  const rawPhone = String(data.get('phone_number') || '').trim();
  if (!rawPhone && role === 'parent') return onboardingError('phone_required');

  const phoneNumber = normalizePhoneNumber(rawPhone, String(data.get('phone_country') ?? ''));
  if (rawPhone && !phoneNumber) return onboardingError('invalid_phone');
  const { error: saveError } = await client.rpc('complete_signup_profile', {
    account_role: role,
    account_name: displayName,
    contact_phone: phoneNumber,
    learner_class: null,
  });
  if (saveError) return onboardingError('failed');
  store.delete(signupSessionCookie);
  store.delete(returnCookie);
  return next ?? '/dashboard';
}
