import Link from 'next/link';
import { io } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { ProfileMenu } from '@/components/account/profile-menu';

export async function LandingAccount() {
  await io();
  const client = await createClient();
  const { data, error } = await client.auth.getClaims();
  const claims = data?.claims;

  if (error || !claims?.sub) {
    return (
      <>
        <Link className="account-link" href="/login">Log in</Link>
        <Link className="account-link account-link-primary" href="/signup">Sign up</Link>
      </>
    );
  }

  const { data: profile } = await client.from('profiles').select('display_name').eq('id', claims.sub).maybeSingle();
  const email = typeof claims.email === 'string' ? claims.email : '';
  const name = profile?.display_name?.trim() || email.split('@')[0] || 'Your account';

  return <ProfileMenu name={name} email={email} />;
}
