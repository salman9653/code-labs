import type { Metadata } from 'next';
import { io } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AuthPage } from '@/components/auth/auth-page';
import { OnboardingForm } from '@/components/auth/onboarding-form';
import { AuthForm, AuthSubmit } from '@/components/auth/auth-form';
import styles from '@/components/auth/auth-page.module.css';
import { createClient } from '@/lib/supabase/server';
import { getSignupState } from '@/lib/supabase/signup-flow';
import { authApi } from '@/features/auth/paths';
import { authPath, returnCookie, safeReturn } from '@/lib/auth-return';
import { getSignupPartner } from '@/features/auth/signup-partner';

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
  await io();
  const client = await createClient();
  const { data: verified } = await client.auth.getClaims();
  const { message, next } = await searchParams;
  const accountId = verified?.claims.sub;
  const destination = safeReturn(next) ?? (accountId ? safeReturn((await cookies()).get(returnCookie)?.value) : undefined);
  if (destination === '/signup/school') redirect(authPath(destination, undefined, message));
  const partner = await getSignupPartner(client, destination);
  if (!accountId) return <AuthPage mode="signup" message={message} next={destination} partner={partner} />;

  const { data: profile, error } = await client.from('profiles').select('id').eq('id', accountId).maybeSingle();
  if (profile) redirect(destination ?? '/dashboard');
  if (error) {
    return <AuthPage mode="signup" partner={partner ?? undefined} signupPanel={{
      title: 'Could not load your account.',
      description: 'Refresh the page to try again.',
      content: null,
    }} />;
  }
  const signup = await getSignupState(client, verified.claims.session_id);
  if (!signup) {
    return <AuthPage mode="signup" partner={partner ?? undefined} signupPanel={{
      title: 'Finish signing up.',
      description: 'You are signed in. Continue to complete your profile.',
      content: <AuthForm action={authApi.resumeSignup}>
        {destination && <input type="hidden" name="next" value={destination} />}
        <AuthSubmit pendingLabel="Continuing…">Continue signup</AuthSubmit>
      </AuthForm>,
    }} />;
  }

  const profileError = message && Object.hasOwn(profileErrors, message) ? profileErrors[message] : null;
  return <AuthPage mode="signup" partner={partner ?? undefined} signupPanel={{
    title: 'Tell us about yourself.',
    description: 'Set up your parent or guardian profile. Students join through an invitation from their guardian.',
    content: <>
      {profileError && <p id="profile-error" className={styles.error} role="alert">{profileError}</p>}
      <OnboardingForm askForName={!signup.googleName} next={destination}
        errorField={message === 'phone_required' || message === 'invalid_phone' ? 'phone' : message === 'profile_invalid' ? 'name' : undefined} />
    </>,
  }} />;
}
