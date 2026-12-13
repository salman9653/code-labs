import Link from 'next/link';
import type { ReactNode } from 'react';
import { ThemeSelector } from '@/app/theme-selector';
import { authApi } from '@/features/auth/paths';
import { authPath } from '@/lib/auth-return';
import { AuthForm, AuthSubmit } from './auth-form';
import { PasswordField } from './password-field';
import styles from './auth-page.module.css';

const errors: Record<string, string> = {
  invalid: 'Enter your email and a password of at least 8 characters.',
  no_session: 'Check your email to confirm your account, then return here to continue.',
  email_unconfirmed: 'This account is still awaiting email confirmation.',
  login_failed: 'Could not log in. Check your email and password and try again.',
  signup_failed: 'Could not create your account. Check your details or try logging in.',
  google_failed: 'Could not start Google sign-in. Please try again.',
  callback_failed: 'Could not complete sign-in. Please try again.',
  password_updated: 'Your password was updated. Log in with your new password.',
};

type SignupPanel = { title: string; description: string; content: ReactNode };

export function AuthPage({ mode, message, signupPanel, next, school, partner }: {
  mode: 'login' | 'signup'; message?: string; signupPanel?: SignupPanel; next?: string; school?: boolean;
  partner?: { name: string; logo_url?: string | null };
}) {
  const isLogin = mode === 'login';
  const invited = next?.startsWith('/invite/');
  const switchHref = isLogin && next === '/signup/school'
    ? '/signup/school'
    : authPath(isLogin ? '/signup' : '/login', next);
  const formError = message && ['invalid', 'login_failed', 'signup_failed', 'email_unconfirmed'].includes(message)
    ? 'auth-form-message' : undefined;
  const confirmation = message === 'no_session' || message === 'email_unconfirmed';
  const messageText = message && (Object.hasOwn(errors, message) ? errors[message] : 'Could not complete the request. Please try again.');
  return <main>
    <header className={styles.header}>
      <Link className="brand" href="/" aria-label="Code Labs home"><span className="brand-mark">c<span>.</span></span> code<span>labs</span></Link>
      <div className={styles.headerActions}><ThemeSelector />
        {signupPanel ? <AuthForm action={authApi.logout}>
          <AuthSubmit size="sm" variant="outline" pendingLabel="Logging out…">Log out</AuthSubmit>
        </AuthForm> : <Link className={styles.headerButton} href={switchHref}>{isLogin ? 'Sign up' : 'Log in'}</Link>}
      </div>
    </header>
    <div className={styles.content}>
      <section className={styles.intro} aria-label="About Code Labs">
        <div className={styles.introTop}><span>✳ &nbsp; A PLACE TO GROW</span><span>CODE LABS / 01</span></div>
        <div><div className={styles.orb} aria-hidden="true"><span>✳</span><b>•ᴗ•</b><i>✦</i></div>
          <h2>Curiosity looks<br/><em>good on you.</em></h2><p>Big ideas, little discoveries, and a whole lot of imagination. Your learning adventure starts here.</p></div>
        <div className={styles.introBottom}>MADE FOR CURIOUS MINDS <span>✦</span></div>
      </section>
      <section className={styles.formSide} aria-labelledby="auth-title">
        <div className={styles.formWrap}>
          {!signupPanel && <Link className={styles.backLink} href="/">← &nbsp; Back to home</Link>}
          {(signupPanel || isLogin) && (
            <div className={styles.eyebrow}><span aria-hidden="true">✳</span> {signupPanel ? 'STEP 2 OF 2' : 'GOOD TO SEE YOU'}</div>
          )}
          {partner && <div className="mb-4 flex items-center gap-3 rounded-xl border border-border bg-card p-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- The school provides an approved public logo URL. */}
            {partner.logo_url && <img src={partner.logo_url} alt="" referrerPolicy="no-referrer" width={42} height={42} className="max-h-11 object-contain" />}
            <p><strong>{partner.name}</strong><br /><span className="text-sm text-muted-foreground">School partner on Code Labs</span></p>
          </div>}
          <h1 id="auth-title">{signupPanel?.title ?? (isLogin ? 'Welcome back.' : school ? 'Start your school workspace.' : invited ? 'Create a Code Labs account.' : 'Create a parent or guardian account.')}</h1>
          <p className={styles.lead}>{signupPanel?.description ?? (isLogin
            ? next === '/signup/school' ? 'Log in to continue setting up your school workspace.' : 'Access your classes or workspace.'
            : school ? 'Set up your school profile, then submit it for Code Labs review.'
              : invited ? 'Create your account to continue accepting your invitation.' : 'Find coding classes and manage your learners in one place.')}</p>
          {signupPanel ? signupPanel.content : <>
          {messageText && (confirmation || message === 'password_updated'
            ? <div id="auth-form-message" className="grid gap-2 rounded-xl border border-border bg-muted p-3 text-sm">
              <p role="status">{messageText}</p>
              {confirmation && <Link className="justify-self-start font-bold underline underline-offset-4" href={authPath('/resend-confirmation', next)}>Resend confirmation email</Link>}
            </div>
            : <p id="auth-form-message" className={styles.error} role="alert">{messageText}</p>)}
          <AuthForm className={styles.form} action={isLogin ? authApi.login : authApi.signup}>
            {next && <input type="hidden" name="next" value={next} />}
            <fieldset className={styles.fields}>
              <label htmlFor="email">Email address<input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" aria-describedby={formError} aria-invalid={formError ? true : undefined} required /></label>
              <PasswordField isLogin={isLogin} errorId={formError} />
              {isLogin && <Link className="justify-self-end text-sm font-bold underline underline-offset-4" href={authPath('/forgot-password', next)}>Forgot password?</Link>}
              <AuthSubmit className={styles.submit} pendingLabel={isLogin ? 'Logging in…' : 'Creating account…'}>{isLogin ? 'Log in' : 'Create account'} <span aria-hidden="true">↗</span></AuthSubmit>
            </fieldset>
          </AuthForm>
          <div className={styles.divider}><span>or continue with</span></div>
          <AuthForm action={authApi.google}>
            <input type="hidden" name="mode" value={mode} />
            {next && <input type="hidden" name="next" value={next} />}
            <AuthSubmit className={styles.google} variant="outline" pendingLabel="Opening Google…"><span aria-hidden="true" className={styles.googleIcon}>G</span> Continue with Google</AuthSubmit>
          </AuthForm>
          <p className={styles.switch}>{isLogin ? 'New to Code Labs?' : 'Already have an account?'} <Link href={switchHref}>{isLogin ? 'Create an account' : 'Log in'} <span aria-hidden="true">↗</span></Link></p>
          {!isLogin && !school && !invited && <>
            <p className="text-sm text-muted-foreground">Students join with an invitation from their guardian.</p>
            <Link className="mt-3 inline-block text-sm font-bold underline underline-offset-4" href="/signup/school">Register a school</Link>
          </>}
          </>}
        </div>
        <p className={styles.footer}>MADE FOR THE MAKERS OF TOMORROW <span>✳</span></p>
      </section>
    </div>
  </main>;
}
