import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Section, timeText } from '@/features/workspaces/forms';
import { getWorkspace, readData, type Batch, type Session } from '@/features/workspaces/server';

export const instant = false;
export const metadata = { title: 'Teacher dashboard | Code Labs' };

export default async function TeachingPage() {
  const work = await getWorkspace();
  if (!work.memberships.some(m => m.role === 'teacher' || m.role === 'school_admin')) notFound();
  const assigned = await readData<{ batch_id: string }[]>(work.client.from('batch_teachers').select('batch_id').eq('profile_id', work.id), []);
  const ids = assigned.map(item => item.batch_id);
  const [batches, sessions] = ids.length ? await Promise.all([
    readData<Batch[]>(work.client.from('batches').select('*').in('id', ids), []),
    readData<Session[]>(work.client.from('class_sessions').select('*').in('batch_id', ids).gte('starts_at', new Date().toISOString()).order('starts_at'), []),
  ]) : [[], []];
  return <div className="grid gap-5">
    <h1 className="font-heading text-4xl">My teaching</h1>
    <Section title="Upcoming sessions">{sessions.length ? <ul className="space-y-3">{sessions.map(session => <li key={session.id}>
      <Link className="underline underline-offset-4" href={'/dashboard/teaching/' + session.batch_id}>{session.title}</Link> · {timeText(session.starts_at)} · {session.status}
    </li>)}</ul> : <p>No upcoming sessions.</p>}</Section>
    <Section title="Assigned batches">{batches.length ? batches.map(batch => <div key={batch.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
      <span>{batch.label} · {work.memberships.find(m => m.organization.id === batch.organization_id)?.organization.name}</span>
      <Button asChild variant="outline"><Link href={'/dashboard/teaching/' + batch.id}>Open batch</Link></Button>
    </div>) : <p>Your assigned batches will appear here.</p>}</Section>
  </div>;
}
