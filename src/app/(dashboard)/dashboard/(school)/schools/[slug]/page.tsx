import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { CommandForm, Notices, Section, Status, TextField, priceText, type Messages } from '@/features/workspaces/forms';
import { BatchManager, CourseManager, type Template, type TemplateVersion } from '@/features/workspaces/school-classes';
import { SchoolLaunch, SchoolRoster, SchoolStaff, type SchoolPeople } from '@/features/workspaces/school-people';
import { getWorkspace, readData, type Batch, type Billing, type Course, type Session, type SupportCase } from '@/features/workspaces/server';

export const instant = false;
export const metadata = { title: 'School dashboard | Code Labs' };
const emptyPeople: SchoolPeople = { staff: [], roster: [], invites: [] };

export default async function SchoolDashboard({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Messages> }) {
  const [{ slug }, work, messages] = await Promise.all([params, getWorkspace(), searchParams]);
  const school = work.memberships.find(m => m.role === 'school_admin' && m.organization?.slug === slug)?.organization;
  if (!school) notFound();
  const path = '/dashboard/schools/' + slug;
  const { client } = work;
  const [people, courses, batches, sessions, assignments, templates, versions, reviews, billing, orders, support] = await Promise.all([
    readData(client.rpc('school_overview', { school: school.id }), emptyPeople),
    readData<Course[]>(client.from('courses').select('*').eq('organization_id', school.id), []),
    readData<Batch[]>(client.from('batches').select('*').eq('organization_id', school.id), []),
    readData<Session[]>(client.from('class_sessions').select('*').eq('organization_id', school.id).order('starts_at'), []),
    readData<{ batch_id: string; profile_id: string }[]>(client.from('batch_teachers').select('batch_id,profile_id').eq('organization_id', school.id), []),
    readData<Template[]>(client.from('course_templates').select('id,title').is('archived_at', null), []),
    readData<TemplateVersion[]>(client.from('course_template_versions').select('id,template_id,version').order('version', { ascending: false }), []),
    readData<{ status: string; feedback?: string }[]>(client.from('organization_verifications').select('status,feedback').eq('organization_id', school.id).order('created_at', { ascending: false }).limit(1), []),
    readData<Billing | null>(client.rpc('billing_summary', { school: school.id }), null),
    readData<{ id: string; mode: string; price_minor: number; provider_minor: number; commission_minor: number }[]>(
      client.from('course_orders').select('id,mode,price_minor,provider_minor,commission_minor').eq('organization_id', school.id).order('created_at', { ascending: false }).limit(30), []),
    readData<SupportCase[]>(client.from('support_cases').select('id,message,status,answer,enrollments!inner(organization_id)').eq('enrollments.organization_id', school.id), []),
  ]);
  const staff = people.staff.filter(m => !m.revoked_at && m.role === 'teacher').map(m => ({ profile_id: m.profile_id, display_name: m.name }));
  return <div className="grid gap-5">
    <div><h1 className="font-heading text-4xl font-medium">{school.name}</h1><p className="mt-1 text-muted-foreground">School administration</p></div>
    <Notices {...messages} />
    <nav aria-label="School dashboard sections" className="flex flex-wrap gap-2">
      {['staff', 'roster', 'courses', 'batches', 'billing'].map(id => <Button asChild variant="outline" key={id}><Link className="capitalize" href={'#' + id}>{id}</Link></Button>)}
    </nav>
    <SchoolLaunch school={school} path={path} review={reviews[0]}
      annualPriceMinor={billing?.terms.length ? undefined : billing?.plan?.price_minor ?? null} />
    <SchoolStaff school={school} path={path} people={people} />
    <SchoolRoster school={school} path={path} people={people} />
    <CourseManager school={school} path={path} courses={courses} versions={versions.filter(v => templates.some(t => t.id === v.template_id))} templates={templates} />
    <BatchManager school={school} path={path} courses={courses} batches={batches} sessions={sessions} teachers={staff} assignments={assignments} />
    <Section id="billing" title="School billing">
      {school.kind === 'school' && <>
        <p>Course commission {(billing?.rate_bps ?? 0) / 100}% · {billing?.override ? 'School rate' : 'Platform default'}</p>
        <Button asChild><Link href={path + '/billing'}>Annual subscription</Link></Button>
      </>}
      <h3 className="font-bold">Recent course orders</h3>
      {orders.length ? <ul className="space-y-2">{orders.map(order => <li key={order.id} className="border-t border-border py-2">
        <Status>{order.mode}</Status> <span>{priceText(order.price_minor)} total · {priceText(order.provider_minor)} provider share · {priceText(order.commission_minor)} commission</span>
      </li>)}</ul> : <p className="text-muted-foreground">No orders yet.</p>}
    </Section>
    <Section title="Family support">{support.length ? support.map(item => <div key={item.id} className="grid gap-2 border-b border-border pb-3">
      <p>{item.message}</p><Status>{item.status}</Status>{item.answer && <p>{item.answer}</p>}
      {item.status === 'open' && <CommandForm domain="class" op="support_resolve" to={path} values={{ id: item.id }} submit="Reply and resolve">
        <TextField label="Reply to the family" name="message" required maxLength={2000} />
      </CommandForm>}
    </div>) : <p>There are no support requests for this school.</p>}</Section>
  </div>;
}
