import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { CatalogCards } from './catalog';
import { CommandForm, Field, Notices, Section, Status, TextField, priceText, timeText, type Messages } from './forms';
import { appLink, getFamilyDashboard, readData, requireFamilyWorkspace, type Learner, type Listing, type SupportCase } from './server';
import { dashboardPaths } from './navigation';
import { Share } from './share';

type Invite = { id: string; learner_id: string; email: string };
type Purchase = { id: string; enrollment_id: string; price_minor: number; mode: string };

export async function FamilyHome({ focusSchool, messages }: { focusSchool?: string; messages: Messages }) {
  const work = await requireFamilyWorkspace();
  const { client } = work;
  const [family, learners, guardianLinks, invites, purchases, support] = await Promise.all([
    getFamilyDashboard(client),
    readData<Learner[]>(client.from('students').select('id,display_name,class,profile_id'), []),
    readData<{ learner_id: string }[]>(client.from('learner_guardians').select('learner_id'), []),
    readData<Invite[]>(client.rpc('guardian_invites'), []),
    readData<Purchase[]>(client.from('course_orders').select('id,enrollment_id,price_minor,mode').eq('payer_id', work.id).order('created_at', { ascending: false }), []),
    readData<SupportCase[]>(client.from('support_cases').select('id,message,status,answer').eq('created_by', work.id), []),
  ]);
  const provider = family.schools.find(school => school.id === focusSchool);
  if (focusSchool && !provider) notFound();
  const listings = provider?.linked ? await readData<Listing[]>(client.rpc('catalog_list', { school: provider.id }), []) : [];
  const managed = new Set(guardianLinks.map(link => link.learner_id));
  const student = learners.some(learner => learner.profile_id === work.id) && managed.size === 0;
  const path = provider ? dashboardPaths.family + '/' + provider.id : dashboardPaths.family;
  const enrollments = provider ? family.enrollments.filter(e => e.organization_id === provider.id) : family.enrollments;
  const now = work.requestTime;
  const upcoming = enrollments.flatMap(enrollment => enrollment.status === 'active' ? enrollment.sessions
    .filter(session => new Date(session.starts_at).getTime() > now)
    .map(session => ({ enrollment, session })) : []).sort((a, b) => a.session.starts_at.localeCompare(b.session.starts_at));
  const updates = new Map(enrollments.filter(item => item.status === 'active')
    .flatMap(item => item.sessions.filter(session => session.changed_at && new Date(session.changed_at).getTime() > now - 14 * 86_400_000)
      .map(session => [session.id, session] as const)));
  return <div className="grid gap-5">
    <div className="family-hero rounded-3xl border p-6 sm:p-8">
      <p className="text-sm font-bold">{provider ? 'My school and classes' : student ? 'My learning' : 'Family dashboard'}</p>
      <h1 className="mt-2 break-words font-heading text-4xl font-medium">{provider?.name ?? ('Welcome, ' + work.profile?.display_name + '.')}</h1>
      <Button asChild className="mt-4"><Link href={dashboardPaths.explore}>Explore classes</Link></Button>
    </div>
    <Notices {...messages} />
    {updates.size > 0 && <Section title="Recent class updates">
      <ul className="grid gap-2">{Array.from(updates.values()).map(session => <li key={session.id} className="rounded-xl bg-muted p-3">
        <Status>{session.status === 'cancelled' ? 'Cancelled' : 'Schedule updated'}</Status> <strong>{session.title}</strong>
        <p>{session.change_note || timeText(session.starts_at)}</p>
      </li>)}</ul>
    </Section>}
    {!focusSchool && !student && <Section title="My learners">
      {!learners.length && <p>Add a learner to start enrolling in classes.</p>}
      {learners.map(learner => <div className="rounded-xl border border-border p-4" key={learner.id}>
        <h3 className="font-bold">{learner.display_name || 'My learner'} · {learner.class}</h3>
        {!learner.profile_id && managed.has(learner.id) && <details className="mt-2">
          <summary className="cursor-pointer">Invite student</summary>
          <div className="mt-3"><CommandForm inline domain="school" op="invite_student" to={path} values={{ learner_id: learner.id }} submit="Create student invite">
            <Field label="Student email" name="email" type="email" required />
          </CommandForm></div>
          {invites.filter(invite => invite.learner_id === learner.id).map(invite => <div className="mt-2" key={invite.id}>
            <Share url={appLink('/invite/' + invite.id)} label="Share student invite" email={invite.email} />
          </div>)}
        </details>}
      </div>)}
      {!student && <details><summary className="cursor-pointer font-bold">Add a learner</summary>
        <div className="mt-3"><CommandForm inline domain="school" op="add_learner" to={path} submit="Add learner">
          <Field label="Learner name" name="name" required maxLength={100} /><Field label="Class or grade" name="grade" required maxLength={80} />
        </CommandForm></div>
      </details>}
      <p className="text-sm text-muted-foreground">Have a school signup link? Open it while signed in to connect your learner.</p>
    </Section>}
    <Section title="Upcoming classes">
      {upcoming.length ? <ul className="grid gap-3">{upcoming.map(({ enrollment, session }) => <li key={enrollment.id + session.id}
        className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-muted/60 p-4">
        <div className="space-y-1">
          <h3 className="font-bold">{session.title}</h3><p>{enrollment.course} · {enrollment.school}</p>
          <p className="text-sm text-muted-foreground">{timeText(session.starts_at)} · {learners.find(l => l.id === enrollment.learner_id)?.display_name ?? work.profile?.display_name}</p>
          {session.status === 'cancelled' && <Status>Cancelled</Status>}
          {session.changed_at && session.status === 'scheduled' && <Status>Schedule updated</Status>}
          {session.change_note && <p>{session.change_note}</p>}
        </div>
        {session.meeting_url && session.status !== 'cancelled' && <Button asChild><a href={session.meeting_url} target="_blank" rel="noreferrer">Join class</a></Button>}
      </li>)}</ul> : <p>No upcoming classes.</p>}
    </Section>
    {provider?.linked && <Section title="Available classes from this school"><CatalogCards listings={listings} /></Section>}
    <Section title="My classes">
      {enrollments.length ? enrollments.map(enrollment => <details key={enrollment.id} className="rounded-xl border border-border p-4">
        <summary className="cursor-pointer font-bold">{enrollment.course} · {enrollment.label} · {enrollment.status}</summary>
        <div className="mt-3 grid gap-3">
          <p>{enrollment.school}</p>
          {enrollment.curriculum && <p className="whitespace-pre-wrap break-words">{enrollment.curriculum}</p>}
          {enrollment.feedback.map((note, index) => <p key={index} className="rounded-lg bg-muted p-2">{note}</p>)}
          {purchases.filter(item => item.enrollment_id === enrollment.id).map(order => <p key={order.id}>
            {order.mode === 'simulated' ? 'Test purchase' : 'Free enrollment'} · {priceText(order.price_minor)}
          </p>)}
          {managed.has(enrollment.learner_id) && <>
            <CommandForm domain="class" op="support_open" to={path} values={{ id: enrollment.id }} submit="Ask for help">
              <TextField name="message" label="What do you need help with?" required maxLength={2000} />
            </CommandForm>
            {enrollment.status === 'active' && <CommandForm inline domain="class" op="withdraw" to={path} values={{ id: enrollment.id }} submit="Withdraw from batch" />}
          </>}
        </div>
      </details>) : <p>Your enrolled classes will appear here.</p>}
    </Section>
    {support.length > 0 && <Section title="Support requests">{support.map(item => <div key={item.id} className="space-y-1 border-b border-border pb-3">
      <Status>{item.status}</Status><p>{item.message}</p>{item.answer && <p>{item.answer}</p>}
    </div>)}</Section>}
  </div>;
}
