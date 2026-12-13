import { AuthPage } from '@/components/auth/auth-page';
import { AuthForm, AuthSubmit } from '@/components/auth/auth-form';
import { Field, Notices, type Messages } from '@/features/workspaces/forms';
import { getIdentity } from '@/features/workspaces/server';

export const metadata = { title: 'School signup | Code Labs' };
export const instant = false;
const path = '/signup/school';

export default async function SchoolSignup({ searchParams }: { searchParams: Promise<Messages & { message?: string }> }) {
  const [identity, messages] = await Promise.all([getIdentity(), searchParams]);
  if (!identity) return <AuthPage mode="signup" school next={path} message={messages.message} />;
  return <AuthPage mode="signup" school next={path} signupPanel={{
    title: 'Create your school workspace',
    description: 'Set up a draft workspace. Code Labs will review your school before you can publish courses or invite parents.',
    content: <div className="grid gap-4">
      <Notices {...messages} />
      <AuthForm action="/api/schools/signup" className="grid gap-4">
        <Field label="Your name" name="display_name" required maxLength={100} autoComplete="name" />
        <Field label="School name" name="name" required maxLength={160} autoComplete="organization" />
        <div className="grid gap-1.5">
          <Field label="School URL name" name="slug" required minLength={3} maxLength={63}
            pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="greenfield-school" aria-describedby="school-slug-help" />
          <p id="school-slug-help" className="text-sm text-muted-foreground">Use lowercase letters, numbers, and hyphens. This will appear in your school links.</p>
        </div>
        <AuthSubmit pendingLabel="Creating workspace…">Create school workspace</AuthSubmit>
      </AuthForm>
    </div>,
  }} />;
}
