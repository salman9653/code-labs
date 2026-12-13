import { AuthPage } from '@/components/auth/auth-page';
import { Button } from '@/components/ui/button';
import { Field, Notices, type Messages } from '@/features/workspaces/forms';
import { getIdentity } from '@/features/workspaces/server';
import { PublicFrame } from '@/features/workspaces/public-frame';

export const metadata = { title: 'School signup | Code Labs' };
export const instant = false;
const path = '/signup/school';

export default async function SchoolSignup({ searchParams }: { searchParams: Promise<Messages & { message?: string }> }) {
  const [identity, messages] = await Promise.all([getIdentity(), searchParams]);
  if (!identity) return <AuthPage mode="signup" school next={path} message={messages.message} />;
  return <PublicFrame title="Create your school workspace" description="Set up your dashboard today. Code Labs reviews your school before families can join and courses go live.">
    <Notices {...messages} />
    <form method="post" action="/api/schools/signup" className="grid gap-3">
      <Field label="Your name" name="display_name" required maxLength={100} autoComplete="name" />
      <Field label="School name" name="name" required maxLength={160} autoComplete="organization" />
      <Field label="School URL name" name="slug" required minLength={3} maxLength={63} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="greenfield-school" />
      <Button type="submit" className="justify-self-start">Create school workspace</Button>
    </form>
  </PublicFrame>;
}
