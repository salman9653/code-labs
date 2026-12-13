import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import { getIdentity } from '@/features/workspaces/server';
import { authPath, mfaPath, safeReturn } from '@/lib/auth-return';
import { canVerifyFactor } from './mfa-policy';
import { hasRecoverySession } from './recovery-session';

export type FactorState = { error?: string; factor?: { id: string; image: string; secret: string } };

export async function beginTotp(form: FormData): Promise<FactorState | null> {
  const identity = await getIdentity();
  if (!identity) return null;
  const { client, claims } = identity;
  if (await hasRecoverySession(claims.session_id)) return { error: 'Finish resetting your password first.' };
  const { data: factors, error: listError } = await client.auth.mfa.listFactors();
  if (listError || !factors) return { error: 'Could not load your authenticators. Try again.' };
  if (factors.all.some(factor => factor.status === 'verified')) {
    return { error: 'Use your existing authenticator to verify this sign-in.' };
  }
  const restart = form.get('restart');
  if (restart) {
    const pending = factors.all.find(factor => factor.id === restart && factor.factor_type === 'totp' && factor.status === 'unverified');
    if (!pending) return { error: 'Refresh the page to check your current authenticator setup.' };
    const { error: removeError } = await client.auth.mfa.unenroll({ factorId: pending.id });
    if (removeError) return { error: 'Could not restart authenticator setup. Refresh the page and try again.' };
  }
  const { data, error } = await client.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Code Labs' });
  if (error?.code === 'mfa_factor_name_conflict') return { error: 'Authenticator setup is already in progress. Refresh this page to continue.' };
  if (error || !data) return { error: 'Could not start authenticator setup.' };
  return { factor: { id: data.id, image: data.totp.qr_code, secret: data.totp.secret } };
}

export async function verifyTotp(form: FormData) {
  const ref = String(form.get('factor') ?? '');
  const code = String(form.get('code') ?? '');
  const identity = await getIdentity();
  const next = safeReturn(form.get('next'));
  const screen = form.get('screen') === '/account/security' ? '/account/security' : '/mfa';
  if (!identity) return authPath('/login', next ?? (screen === '/account/security' ? screen : undefined));
  const { client, claims } = identity;
  if (await hasRecoverySession(claims.session_id)) return '/reset-password';
  const failed = mfaPath(next, 'code', screen);
  if (!/^[0-9a-f-]{36}$/i.test(ref) || !/^\d{6}$/.test(code)) return failed;
  const { data: factors, error: listError } = await client.auth.mfa.listFactors();
  if (listError || !factors) return mfaPath(next, 'load', screen);
  const factor = factors.all.find(item => item.id === ref);
  if (!factor || !canVerifyFactor(factor, factors.all.some(item => item.status === 'verified'))) return failed;
  const { error } = await client.auth.mfa.challengeAndVerify({ factorId: ref, code });
  if (error) return failed;
  return next ?? '/dashboard';
}

export async function getAuthenticatorForm(client: SupabaseClient) {
  const { data, error } = await client.auth.mfa.listFactors();
  const factors = (data?.totp ?? []).map(factor => ({ id: factor.id, name: factor.friendly_name || 'Authenticator app' }));
  const hasVerifiedFactor = data?.all.some(factor => factor.status === 'verified');
  const pendingFactorId = !hasVerifiedFactor
    ? data?.all.find(factor => factor.factor_type === 'totp' && factor.status === 'unverified')?.id
    : undefined;
  return { factors, pendingFactorId, error: Boolean(error || !data || (hasVerifiedFactor && !factors.length)) };
}
