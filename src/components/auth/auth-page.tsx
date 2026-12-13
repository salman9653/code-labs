import Link from 'next/link';
import type { ReactNode } from 'react';
import { ThemeSelector } from '@/app/theme-selector';
import { Button } from '@/components/ui/button';
import { authApi } from '@/features/auth/paths';
import { authPath } from '@/lib/auth-return';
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
};

type SignupPanel = { title: string; description: string; content: ReactNode };

export function AuthPage({ mode, message, signupPanel, next, school, partner }: {
  mode: 'login' | 'signup'; message?: string; signupPanel?: SignupPanel; next?: string; school?: boolean;
  partner?: { name: string; logo_url?: string | null };
}) {
  const isLogin = mode === 'login';
  return <main>
    <header className={styles.header}>
      <Link className="brand" href="/" aria-label="Code Labs home"><span className="brand-mark">c<span>.</span></span> code<span>labs</span></Link>
      <div className={styles.headerActions}><ThemeSelector /><Link className={styles.headerButton} href={authPath(isLogin ? '/signup' : '/login', next)}>{isLogin ? 'Sign up' : 'Log in'}</Link></div>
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
          <h1 id="auth-title">{signupPanel?.title ?? (isLogin ? 'Welcome back.' : school ? 'Start your school workspace.' : 'Create a Code Labs account.')}</h1>
          <p className={styles.lead}>{signupPanel?.description ?? (isLogin ? 'Access your classes or staff workspace.' : school ? 'Set up your school profile, then submit it for Code Labs review.' : 'Find classes and manage your learning in one place.')}</p>
          {signupPanel ? signupPanel.content : <>
          {message && <p className={styles.error} role="alert">{Object.hasOwn(errors, message) ? errors[message] : 'Could not complete the request. Please try again.'}</p>}
          <form className={styles.form} method="post" action={isLogin ? authApi.login : authApi.signup}>
            {next && <input type="hidden" name="next" value={next} />}
            <fieldset className={styles.fields}>
              <label htmlFor="email">Email address<input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></label>
              <PasswordField isLogin={isLogin} />
              <Button className={styles.submit} type="submit">{isLogin ? 'Log in' : 'Create account'} <span aria-hidden="true">↗</span></Button>
            </fieldset>
          </form>
          <div className={styles.divider}><span>or continue with</span></div>
          <form method="post" action={authApi.google}>
            <input type="hidden" name="mode" value={mode} />
            {next && <input type="hidden" name="next" value={next} />}
            <Button className={styles.google} type="submit" variant="outline"><span aria-hidden="true" className={styles.googleIcon}>G</span> Continue with Google</Button>
          </form>
          <p className={styles.switch}>{isLogin ? 'New to Code Labs?' : 'Already have an account?'} <Link href={isLogin && next === '/signup/school' ? '/signup/school' : authPath(isLogin ? '/signup' : '/login', next)}>{isLogin ? 'Create an account' : 'Log in'} <span aria-hidden="true">↗</span></Link></p>
          </>}
        </div>
        <p className={styles.footer}>MADE FOR THE MAKERS OF TOMORROW <span>✳</span></p>
      </section>
    </div>
  </main>;
}
