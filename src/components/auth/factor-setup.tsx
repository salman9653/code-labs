'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import type { FactorState } from '@/features/auth/mfa-actions';
import { authApi } from '@/features/auth/paths';
import { AuthForm, AuthSubmit } from './auth-form';

async function enrollAuthenticator(_state: FactorState, form: FormData): Promise<FactorState> {
  try {
    const response = await fetch(authApi.enrollAuthenticator, { method: 'POST', body: form });
    if (response.ok || response.status === 401) return await response.json() as FactorState;
  } catch {
    // Keep the current setup visible if the request fails.
  }
  return { error: 'Could not start authenticator setup.' };
}

export function FactorSetup({ next, screen, factors, pendingFactorId }: {
  next: string; screen: '/mfa' | '/account/security'; factors: { id: string; name: string }[]; pendingFactorId?: string;
}) {
  const [state, enroll, pending] = useActionState<FactorState, FormData>(enrollAuthenticator, {});
  if (!factors.length && !pendingFactorId && !state.factor) return <form action={enroll} className="space-y-3">
    {state.error && <p role="alert">{state.error}</p>}
    <Button type="submit" disabled={pending}>{pending ? 'Starting…' : 'Set up authenticator'}</Button>
  </form>;
  return <div className="grid gap-4">
    {state.error && <p role="alert">{state.error}</p>}
    <AuthForm action={authApi.verifyAuthenticator} className="grid gap-4">
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="screen" value={screen} />
      {state.factor ? <>
        {/* eslint-disable-next-line @next/next/no-img-element -- Supabase returns an ephemeral QR data URI. */}
        <img src={state.factor.image} width={180} height={180} alt="Scan with your authenticator app" />
        <p className="break-all">Manual setup key <code>{state.factor.secret}</code></p>
        <input type="hidden" name="factor" value={state.factor.id} />
      </> : factors.length ? <label className="grid gap-1">Authenticator
        <select name="factor" className="min-h-11 rounded-xl border border-input bg-background px-3">
          {factors.map(factor => <option key={factor.id} value={factor.id}>{factor.name}</option>)}
        </select>
      </label> : <>
        <p>Enter the code if you already added Code Labs to your authenticator app.</p>
        <input type="hidden" name="factor" value={pendingFactorId} />
      </>}
      <label className="grid gap-1">Six-digit code
        <input name="code" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" maxLength={6}
          className="min-h-11 rounded-xl border border-input bg-background px-3" />
      </label>
      <AuthSubmit pendingLabel="Verifying…" className="justify-self-start">Verify code</AuthSubmit>
    </AuthForm>
    {!factors.length && pendingFactorId && !state.factor && <form action={enroll}>
      <input type="hidden" name="restart" value={pendingFactorId} />
      <Button type="submit" variant="outline" disabled={pending}>{pending ? 'Starting…' : 'Restart authenticator setup'}</Button>
    </form>}
  </div>;
}
