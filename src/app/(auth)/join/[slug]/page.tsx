import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { authPath } from '@/lib/auth-return';
import { createClient } from '@/lib/supabase/server';
import { acceptWorkspaceLink } from '@/features/workspaces/actions';
import { Choice, Notices, Section, type Messages } from '@/features/workspaces/forms';
import { MailboxForm } from '@/features/workspaces/mailbox-form';
import { PublicFrame } from '@/features/workspaces/public-frame';
import { getIdentity, readData, type Learner, type Organization } from '@/features/workspaces/server';

export const instant = false;
export const metadata = { title: 'Join your school | Code Labs' };
type Claim = { id: string; name: string; grade: string };

export default async function JoinSchool({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Messages> }) {
  const [{ slug }, identity, messages, client] = await Promise.all([params, getIdentity(), searchParams, createClient()]);
  const school = await readData<Organization | null>(client.rpc('school_brand', { school_slug: slug }), null);
  if (!school) notFound();
  const path = '/join/' + school.slug;
  const [claims, learners, profile] = identity ? await Promise.all([
    readData<Claim[]>(client.rpc('claim_school', { school: school.id }), []),
    readData<Learner[]>(client.from('students').select('id,display_name,class'), []),
    readData<{ role: string } | null>(client.from('profiles').select('role').eq('id', identity.id).maybeSingle(), null),
  ]) : [[], [], null];
  return <PublicFrame title={'Join ' + school.name} description={school.description || 'Connect your learner to your school’s coding classes on Code Labs.'}>
    {/* eslint-disable-next-line @next/next/no-img-element -- A verified school may provide its own logo URL. */}
    {school.logo_url && <img src={school.logo_url} alt={school.name + ' logo'} width={120} height={120} className="max-h-24 object-contain object-left" referrerPolicy="no-referrer" />}
    <Notices {...messages} />
    {!identity || !profile ? <div className="flex flex-wrap gap-3">
      <Button asChild><Link href={authPath('/signup', path)}>{identity ? 'Complete your family profile' : 'Create family account'}</Link></Button>
      {!identity && <Button asChild variant="outline"><Link href={authPath('/login', path)}>Log in</Link></Button>}
    </div> : <>
      {claims.length > 0 ? <Section title="Connect a learner">
        {claims.map(claim => <form key={claim.id} action={acceptWorkspaceLink.bind(null, 'school', school.id, path)}
          className="grid gap-3 rounded-xl border border-border p-4">
          <p className="font-bold">{claim.name} · {claim.grade}</p>
          <input type="hidden" name="record_id" value={claim.id} />
          <Choice label="Learner profile" name="existing_learner"><option value="">Add as a new learner</option>
            {learners.map(learner => <option key={learner.id} value={learner.id}>{learner.display_name} · {learner.class}</option>)}
          </Choice>
          <Button type="submit" className="justify-self-start">Connect learner</Button>
        </form>)}
      </Section> : <Section title="Verify the guardian email"><MailboxForm kind="school" target={school.id} path={path} /></Section>}
      <Link href="/dashboard" className="underline underline-offset-4">Back to my dashboard</Link>
    </>}
  </PublicFrame>;
}
