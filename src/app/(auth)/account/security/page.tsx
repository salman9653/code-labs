import { PublicFrame } from '@/features/workspaces/public-frame';
import { Notices } from '@/features/workspaces/forms';
import { requireIdentity } from '@/features/workspaces/server';
import { safeReturn } from '@/lib/auth-return';
import { FactorSetup } from './factor-setup';

export const instant = false;
export const metadata = { title: 'Account security | Code Labs' };

export default async function SecurityPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const [{ client }, query] = await Promise.all([requireIdentity('/account/security'), searchParams]);
  const { data, error } = await client.auth.mfa.listFactors();
  const factors = (data?.totp ?? []).map(factor => ({ id: factor.id, name: factor.friendly_name || 'Authenticator app' }));
  const pendingFactor = data?.all.find(factor => factor.factor_type === 'totp' && factor.status === 'unverified');
  return <PublicFrame title="Account security" description="Use your authenticator app to complete two-step verification.">
    <Notices error={error ? 'Could not load your authenticators.' : query.error ? 'The code could not be verified. Try the latest code.' : undefined} />
    {!error && <FactorSetup factors={factors} pendingFactorId={pendingFactor?.id} next={safeReturn(query.next) ?? '/dashboard'} />}
  </PublicFrame>;
}
