import Link from 'next/link';
import { Check, CircleHelp, GraduationCap } from 'lucide-react';
import { ThemeSelector } from '@/app/theme-selector';
import { acceptTeacherInvite, activateTeacher } from '@/app/(auth)/auth/teacher-invite/actions';
import { Brand } from '@/components/landing/brand';
import { PasswordField } from './password-field';
import { TeacherInviteSubmit } from './teacher-invite-submit';
import authStyles from './auth-page.module.css';
import styles from './teacher-invite-view.module.css';

type InvitationState = { kind: 'accept'; token: string } | { kind: 'password' } | { kind: 'link-required' };

const steps = [
  { title: 'Accept the invitation', details: 'Confirm the invitation your Code Labs administrator shared with you.' },
  { title: 'Set your password', details: 'Create the password you’ll use to sign in.' },
  { title: 'Open your dashboard', details: 'Use the email address your administrator invited to sign in as a teacher.' },
];

const copy = {
  accept: {
    title: 'You’re invited to teach',
    description: 'Accept your Code Labs invitation to start setting up your teacher account.',
  },
  password: {
    title: 'Set your password',
    description: 'Choose at least 8 characters for your teacher account.',
  },
  'link-required': {
    title: 'Open your invitation',
    description: 'Use the invitation link your Code Labs administrator shared with you.',
  },
} as const;

export function TeacherInviteView({ state, message }: { state: InvitationState; message?: string }) {
  const { title, description } = copy[state.kind];
  const currentStep = state.kind === 'password' ? 1 : state.kind === 'accept' ? 0 : -1;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Brand href="/" />
        <ThemeSelector />
      </header>

      <main className={styles.layout}>
        <section className={styles.account} aria-labelledby="teacher-invite-title">
          <div className={styles.accountType}>
            <span className={styles.accountIcon}><GraduationCap aria-hidden="true" /></span>
            <span>Teacher account</span>
          </div>
          <h1 id="teacher-invite-title" className={styles.title}>
            {state.kind === 'link-required' && message ? 'Invitation unavailable' : title}
          </h1>
          {!(state.kind === 'link-required' && message) && <p className={styles.description}>{description}</p>}

          {message && <p className={authStyles.error} role="alert">{message}</p>}

          {state.kind === 'accept' && (
            <form action={acceptTeacherInvite} className={styles.form}>
              <input type="hidden" name="token_hash" value={state.token} />
              <TeacherInviteSubmit label="Accept invitation" pendingLabel="Accepting invitation…" />
            </form>
          )}
          {state.kind === 'password' && (
            <form action={activateTeacher} className={styles.form}>
              <div className={authStyles.fields}><PasswordField isLogin={false} /></div>
              <TeacherInviteSubmit label="Activate teacher account" pendingLabel="Activating account…" />
            </form>
          )}

          <div className={styles.signIn}>
            <span>Already have an account?</span>
            <Link href="/login">Log in</Link>
          </div>
        </section>

        <aside className={styles.guide} aria-labelledby="teacher-invite-guide">
          <h2 id="teacher-invite-guide" className={styles.guideTitle}>How setup works</h2>
          <ol className={styles.steps}>
            {steps.map(({ title, details }, index) => (
              <li key={title} className={styles.step} aria-current={index === currentStep ? 'step' : undefined}>
                <span className={styles.stepMarker} aria-hidden="true">
                  {index < currentStep ? <Check size={16} /> : index + 1}
                </span>
                <div>
                  <p className={styles.stepTitle}>{title}</p>
                  <p className={styles.stepDetails}>{details}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className={styles.help}>
            <CircleHelp aria-hidden="true" />
            <span><strong>Need help?</strong> Contact the Code Labs administrator who invited you.</span>
          </p>
        </aside>
      </main>
    </div>
  );
}
