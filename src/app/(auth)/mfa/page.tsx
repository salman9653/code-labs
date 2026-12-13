import { redirect } from 'next/navigation';
import { AuthCard } from '@/components/auth/auth-card';
import { AuthForm, AuthSubmit } from '@/components/auth/auth-form';
import { FactorSetup } from '@/components/auth/factor-setup';
import { readWorkspaceAccess } from '@/features/auth/access';
import { getAuthenticatorForm } from '@/features/auth/mfa-actions';
import { requiresMfa } from '@/features/auth/mfa-policy';
import { authApi } from '@/features/auth/paths';
import { requireIdentity } from '@/features/workspaces/server';
import { safeReturn } from '@/lib/auth-return';

export const instant = false;
export const metadata = { title: 'Verify your sign-in | Code Labs', robots: { index: false } };

export default async function MfaPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const query = await searchParams;
  const next = safeReturn(query.next) ?? '/dashboard';
  const { client } = await requireIdentity(next);
  if (!requiresMfa(await readWorkspaceAccess(client))) redirect(next);
  const { factors, pendingFactorId, error } = await getAuthenticatorForm(client);
  return <AuthCard title="Verify your sign-in"
    description={factors.length ? 'Enter the six-digit code from your authenticator app.' : 'Set up an authenticator app to finish signing in.'}>
    {error || query.error === 'load'
      ? <p role="alert" className="text-destructive">Could not load your authenticators. Refresh this page to try again.</p>
      : query.error === 'code' && <p role="alert" className="text-destructive">The code could not be verified. Enter the latest code and try again.</p>}
    {!error && <FactorSetup next={next} screen="/mfa" factors={factors} pendingFactorId={pendingFactorId} />}
    {factors.length > 0 && <p className="text-sm text-muted-foreground">Lost access to your authenticator? Contact your Code Labs administrator.</p>}
    <AuthForm action={authApi.logout}>
      <AuthSubmit pendingLabel="Logging out…" variant="outline">Log out</AuthSubmit>
    </AuthForm>
  </AuthCard>;
}
