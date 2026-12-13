import 'server-only';

import { getIdentity } from '@/features/workspaces/server';
import { authPath, safeReturn } from '@/lib/auth-return';

export type FactorState = { error?: string; factor?: { id: string; image: string; secret: string } };

export async function beginTotp(form: FormData): Promise<FactorState | null> {
  const identity = await getIdentity();
  if (!identity) return null;
  const { client } = identity;
  const restart = form.get('restart');
  if (restart) {
    const { data: factors, error: listError } = await client.auth.mfa.listFactors();
    const pending = factors?.all.find(factor => factor.id === restart && factor.factor_type === 'totp' && factor.status === 'unverified');
    if (listError || !pending) return { error: 'Refresh the page to check your current authenticator setup.' };
    const { error: removeError } = await client.auth.mfa.unenroll({ factorId: pending.id });
    if (removeError) return { error: 'Could not restart authenticator setup. Refresh the page and try again.' };
  }
  const { data, error } = await client.auth.mfa.enroll({ factorType: 'totp' });
  if (error?.code === 'mfa_factor_name_conflict') return { error: 'Authenticator setup is already in progress. Refresh this page to continue.' };
  if (error || !data) return { error: 'Could not start authenticator setup.' };
  return { factor: { id: data.id, image: data.totp.qr_code, secret: data.totp.secret } };
}

export async function verifyTotp(form: FormData) {
  const ref = String(form.get('factor') ?? '');
  const code = String(form.get('code') ?? '');
  const identity = await getIdentity();
  if (!identity) return authPath('/login', '/account/security');
  const { client } = identity;
  if (!/^[0-9a-f-]{36}$/i.test(ref) || !/^\d{6}$/.test(code)) return '/account/security?error=code';
  const { error } = await client.auth.mfa.challengeAndVerify({ factorId: ref, code });
  if (error) return '/account/security?error=code';
  return safeReturn(form.get('next')) ?? '/dashboard';
}
