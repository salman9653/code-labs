import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthPage } from '@/components/auth/auth-page';
import { OnboardingForm } from '@/components/auth/onboarding-form';
import { Button } from '@/components/ui/button';
import styles from '@/components/auth/auth-page.module.css';
import { createClient } from '@/lib/supabase/server';
import { getSignupState } from '@/lib/supabase/signup-flow';
import { authApi } from '@/features/auth/paths';
import { safeReturn } from '@/lib/auth-return';

export const metadata: Metadata = { title: 'Sign up | Code Labs' };
export const instant = false;

const profileErrors: Record<string, string> = {
  phone_required: 'Enter your phone number to continue as a parent.',
  invalid_phone: 'Enter a valid phone number for the selected country code.',
  invalid_class: 'Choose a class from the list.',
  profile_invalid: 'Check your profile details and try again.',
  failed: 'Could not save your profile. Please try again.',
};

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ message?: string; next?: string }> }) {
  const client = await createClient();
  const { data: verified } = await client.auth.getClaims();
  const { message, next } = await searchParams;
  const destination = safeReturn(next);
  const partner = destination?.startsWith('/join/')
    ? (await client.rpc('school_brand', { school_slug: destination.split('/')[2] })).data as { name: string; logo_url?: string } | null
    : null;
  const accountId = verified?.claims.sub;
  if (!accountId) return <AuthPage mode="signup" message={message} next={destination} partner={partner ?? undefined} />;

  const { data: profile, error } = await client.from('profiles').select('id').eq('id', accountId).maybeSingle();
  if (profile) redirect(safeReturn(next) ?? '/dashboard');
  if (error) {
    return <AuthPage mode="signup" partner={partner ?? undefined} signupPanel={{
      title: 'Could not load your account.',
      description: 'Refresh the page to try again.',
      content: <form method="post" action={authApi.logout}><Button type="submit" variant="outline">Log out</Button></form>,
    }} />;
  }
  const signup = await getSignupState(client, verified.claims.session_id);
  if (!signup) {
    return <AuthPage mode="signup" partner={partner ?? undefined} signupPanel={{
      title: 'Finish signing up.',
      description: 'You are signed in. Continue to complete your profile.',
      content: <div className="grid gap-3">
        <form method="post" action={authApi.resumeSignup}><Button type="submit">Continue signup</Button></form>
        <form method="post" action={authApi.logout}><Button type="submit" variant="outline">Log out</Button></form>
      </div>,
    }} />;
  }

  const profileError = message && Object.hasOwn(profileErrors, message) ? profileErrors[message] : null;
  return <AuthPage mode="signup" partner={partner ?? undefined} signupPanel={{
    title: 'Tell us about yourself.',
    description: 'Set up your parent or guardian profile. Students join through an invitation from their guardian.',
    content: <>
      {profileError && <p className={styles.error} role="alert">{profileError}</p>}
      <OnboardingForm askForName={!signup.googleName} />
    </>,
  }} />;
}
