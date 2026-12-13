import Link from 'next/link';
import { authApi } from '@/features/auth/paths';
import { authPath } from '@/lib/auth-return';
import { AuthCard } from './auth-card';
import { AuthForm, AuthSubmit } from './auth-form';
import styles from './auth-page.module.css';

export function AuthEmailForm({ kind, next, message }: { kind: 'recovery' | 'confirmation'; next?: string; message?: string }) {
  const recovery = kind === 'recovery';
  const sent = message === 'sent';
  const invalid = message === 'invalid_email';
  return <AuthCard title={recovery ? 'Reset your password' : 'Resend confirmation email'}
    description={recovery ? 'Enter the email address you use for Code Labs.' : 'Enter the email address you used to sign up.'}>
    {sent && <p role="status" className="rounded-xl bg-muted p-3 text-sm">
      If the address is eligible, you’ll receive an email. Open the link in this browser and check your spam folder if it doesn’t arrive.
    </p>}
    {message === 'expired' && <p role="alert" className={styles.error}>This reset link is invalid or expired. Request a new one to continue.</p>}
    {invalid && <p id="email-request-error" role="alert" className={styles.error}>Enter a valid email address.</p>}
    <AuthForm action={recovery ? authApi.requestPasswordReset : authApi.resendConfirmation} className={styles.fields}>
      {next && <input name="next" type="hidden" value={next} />}
      <label>Email address
        <input name="email" type="email" autoComplete="email" required maxLength={254}
          aria-invalid={invalid || undefined} aria-describedby={invalid ? 'email-request-error' : undefined} />
      </label>
      <AuthSubmit pendingLabel="Sending…">{recovery ? 'Send password reset link' : 'Send confirmation email'}</AuthSubmit>
    </AuthForm>
    <Link className="justify-self-start text-sm font-bold underline underline-offset-4" href={authPath('/login', next)}>Back to log in</Link>
  </AuthCard>;
}
