import { redirect } from 'next/navigation';
import { AuthCard } from '@/components/auth/auth-card';
import { AuthForm, AuthSubmit } from '@/components/auth/auth-form';
import { PasswordField } from '@/components/auth/password-field';
import styles from '@/components/auth/auth-page.module.css';
import { authApi } from '@/features/auth/paths';
import { hasRecoverySession } from '@/features/auth/recovery-session';
import { getIdentity } from '@/features/workspaces/server';

export const instant = false;
export const metadata = { title: 'Choose a new password | Code Labs', robots: { index: false } };
const errors: Record<string, string> = {
  invalid: 'Use at least 8 characters and keep the password under 73 bytes.',
  mismatch: 'The passwords don’t match.',
  failed: 'Could not update your password. Try a different password or request a new reset link.',
};

export default async function ResetPassword({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  const [identity, { message }] = await Promise.all([getIdentity(), searchParams]);
  if (!identity || !(await hasRecoverySession(identity.claims.session_id))) redirect('/forgot-password?message=expired');
  const error = message && Object.hasOwn(errors, message) ? errors[message] : undefined;
  return <AuthCard title="Choose a new password" description="After you save your password, log in again to continue.">
    {error && <p id="password-reset-error" role="alert" className={styles.error}>{error}</p>}
    <AuthForm action={authApi.updatePassword} className={styles.fields}>
      <PasswordField isLogin={false} errorId={error ? 'password-reset-error' : undefined} />
      <label>Confirm new password
        <input name="confirmation" type="password" autoComplete="new-password" required minLength={8}
          aria-invalid={error ? true : undefined} aria-describedby={error ? 'password-reset-error' : undefined} />
      </label>
      <AuthSubmit pendingLabel="Saving password…">Save new password</AuthSubmit>
    </AuthForm>
  </AuthCard>;
}
