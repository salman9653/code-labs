'use server';

import { redirect } from 'next/navigation';
import { requireIdentity } from '@/features/workspaces/server';
import { safeReturn } from '@/lib/auth-return';

export type FactorState = { error?: string; factor?: { id: string; image: string; secret: string } };

export async function beginTotp(_state: FactorState, form: FormData): Promise<FactorState> {
  const { client } = await requireIdentity('/account/security');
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

export async function verifyTotp(next: string, form: FormData) {
  const ref = String(form.get('factor') ?? '');
  const code = String(form.get('code') ?? '');
  const { client } = await requireIdentity('/account/security');
  if (!/^[0-9a-f-]{36}$/i.test(ref) || !/^\d{6}$/.test(code)) redirect('/account/security?error=code');
  const { error } = await client.auth.mfa.challengeAndVerify({ factorId: ref, code });
  if (error) redirect('/account/security?error=code');
  redirect(safeReturn(next) ?? '/dashboard');
}
