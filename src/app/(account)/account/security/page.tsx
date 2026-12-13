import { PublicFrame } from '@/features/workspaces/public-frame';
import { Notices } from '@/features/workspaces/forms';
import { requireIdentity } from '@/features/workspaces/server';
import { safeReturn } from '@/lib/auth-return';
import { FactorSetup } from '@/components/auth/factor-setup';
import { getAuthenticatorForm } from '@/features/auth/mfa-actions';

export const instant = false;
export const metadata = { title: 'Account security | Code Labs' };

export default async function SecurityPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const [{ client }, query] = await Promise.all([requireIdentity('/account/security'), searchParams]);
  const { factors, pendingFactorId, error } = await getAuthenticatorForm(client);
  return <PublicFrame title="Account security" description="Use your authenticator app to complete two-step verification.">
    <Notices error={error || query.error === 'load' ? 'Could not load your authenticators.' : query.error ? 'The code could not be verified. Try the latest code.' : undefined} />
    {!error && <FactorSetup factors={factors} pendingFactorId={pendingFactorId} screen="/account/security" next={safeReturn(query.next) ?? '/dashboard'} />}
  </PublicFrame>;
}
