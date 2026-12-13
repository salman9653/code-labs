import Link from 'next/link';
import { randomUUID } from 'node:crypto';
import { notFound, redirect } from 'next/navigation';
import { authPath } from '@/lib/auth-return';
import { PublicFrame } from '@/features/workspaces/public-frame';
import { Choice, CommandForm, Notices, Section, priceText, type Messages } from '@/features/workspaces/forms';
import { getWorkspace, readData, type Learner, type Listing } from '@/features/workspaces/server';

export const instant = false;
export const metadata = { title: 'Course checkout | Code Labs', robots: { index: false } };

export default async function CheckoutPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Messages> }) {
  const [{ id }, work, messages] = await Promise.all([params, getWorkspace(), searchParams]);
  if (!/^[a-f0-9-]{36}$/i.test(id)) notFound();
  const path = '/checkout/' + id;
  if (!work.profile) redirect(authPath('/signup', path));
  const [batch, learners, guardianLinks] = await Promise.all([
    readData<Listing | null>(work.client.rpc('checkout_quote', { batch: id }), null),
    readData<Learner[]>(work.client.from('students').select('id,display_name,class'), []),
    readData<{ learner_id: string }[]>(work.client.from('learner_guardians').select('learner_id'), []),
  ]);
  if (!batch) notFound();
  const managed = new Set(guardianLinks.map(link => link.learner_id));
  const selectable = learners.filter(learner => managed.has(learner.id));
  return <PublicFrame title="Course checkout" description={batch.school + ' · ' + batch.course}>
    <Notices {...messages} />
    <Section title={batch.label}>
      <p className="break-words">{batch.summary}</p>
      <p className="text-xl font-bold">{batch.price_minor > 0 ? priceText(batch.price_minor) : 'Free enrollment'}</p>
      {batch.price_minor > 0 && <p className="rounded-xl bg-muted p-3">Test checkout. No money will be collected.</p>}
      {selectable.length === 0 ? <p><Link className="underline" href="/dashboard">Add a learner you manage</Link> before enrolling.</p> :
        batch.available <= 0 ? <p>This batch is full.</p> :
        batch.price_minor > 0 && !batch.simulated ? <p>Test checkout is disabled in this environment.</p> :
        <CommandForm domain="billing" op="book" to={path}
          values={{ id, request_id: randomUUID(), expected_minor: batch.price_minor }} submit={batch.price_minor ? 'Pay (test)' : 'Enroll learner'}>
          <Choice label="Learner" name="learner_id" required>{selectable.map(learner => <option key={learner.id} value={learner.id}>{learner.display_name} · {learner.class}</option>)}</Choice>
        </CommandForm>}
    </Section>
  </PublicFrame>;
}
