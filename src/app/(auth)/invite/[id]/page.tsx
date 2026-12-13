import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { authPath } from '@/lib/auth-return';
import { Notices, Section, type Messages } from '@/features/workspaces/forms';
import { MailboxForm } from '@/features/workspaces/mailbox-form';
import { PublicFrame } from '@/features/workspaces/public-frame';
import { getIdentity } from '@/features/workspaces/server';

export const instant = false;
export const metadata = { title: 'Accept invitation | Code Labs', robots: { index: false } };

export default async function InvitePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Messages> }) {
  const [{ id }, identity, messages] = await Promise.all([params, getIdentity(), searchParams]);
  if (!/^[a-f0-9-]{36}$/i.test(id)) notFound();
  const path = '/invite/' + id;
  return <PublicFrame title="Accept your invitation" description="Use your Code Labs account and verify the email the invitation was sent to.">
    <Notices {...messages} />
    {identity ? <Section title="Verify your invitation"><MailboxForm kind="invite" target={id} path={path} /></Section> :
      <div className="flex flex-wrap gap-3">
        <Button asChild><Link href={authPath('/login', path)}>Log in</Link></Button>
        <Button asChild variant="outline"><Link href={authPath('/signup', path)}>Create account</Link></Button>
      </div>}
  </PublicFrame>;
}
