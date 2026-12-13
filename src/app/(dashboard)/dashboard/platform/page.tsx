import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Choice, CommandForm, Field, Notices, Section, Status, TextField, priceText, type Messages } from '@/features/workspaces/forms';
import { dashboardPaths } from '@/features/workspaces/navigation';
import { getWorkspace, readData, type Billing, type Organization, type SupportCase } from '@/features/workspaces/server';
import type { Template } from '@/features/workspaces/school-classes';

export const instant = false;
export const metadata = { title: 'Platform dashboard | Code Labs' };
const path = dashboardPaths.platform;
type Review = { id: string; status: string; evidence: string; feedback?: string };
type PlatformData = { organizations: (Organization & { review?: Review })[]; audit: { id: string; action: string; reason: string }[] };

export default async function PlatformDashboard({ searchParams }: { searchParams: Promise<Messages> }) {
  const [work, messages] = await Promise.all([getWorkspace(), searchParams]);
  if (!work.access.platform_assigned) notFound();
  if (!work.access.platform_access) return <Section title="Verify your platform sign-in">
    <p>Complete two-step verification to manage Code Labs.</p>
    <Button asChild><Link href="/account/security?next=/dashboard/platform">Verify with authenticator</Link></Button>
  </Section>;
  const { client } = work;
  const [data, billing, templates, support, rates] = await Promise.all([
    readData<PlatformData>(client.rpc('platform_reviews'), { organizations: [], audit: [] }),
    readData<Billing | null>(client.rpc('billing_summary', { school: null }), null),
    readData<Template[]>(client.from('course_templates').select('*').order('title'), []),
    readData<SupportCase[]>(client.from('support_cases').select('id,message,status,answer').order('created_at', { ascending: false }).limit(30), []),
    readData<Record<string, { rate_bps: number; override: boolean }>>(client.rpc('platform_school_rates'), {}),
  ]);
  return <div className="grid gap-5">
    <div><h1 className="font-heading text-4xl">Platform administration</h1><p className="text-muted-foreground">{data.organizations.length} organizations · {data.organizations.filter(o => o.review?.status === 'pending').length} schools awaiting review</p></div>
    <Notices {...messages} />
    <Section title="School review and access">
      {data.organizations.map(org => <details key={org.id} className="rounded-xl border border-border p-4">
        <summary className="cursor-pointer font-bold">{org.name} · {org.status}</summary>
        <div className="mt-3 grid gap-4">
          {org.review && <div className="space-y-2"><Status>{org.review.status.replaceAll('_', ' ')}</Status><p className="break-words">{org.review.evidence}</p>{org.review.feedback && <p>{org.review.feedback}</p>}</div>}
          {org.review?.status === 'pending' && <CommandForm domain="school" op="review" to={path} values={{ id: org.review.id }} submit="Record review">
            <Choice label="Decision" name="decision"><option value="approved">Approve</option><option value="changes_requested">Request changes</option><option value="declined">Decline</option></Choice>
            <TextField label="Feedback to school" name="feedback" maxLength={1000} />
          </CommandForm>}
          {org.kind === 'school' && ['active', 'suspended'].includes(org.status) && <CommandForm inline domain="school" op="school_status" to={path}
            values={{ organization_id: org.id, status: org.status === 'active' ? 'suspended' : 'active' }} submit={org.status === 'active' ? 'Suspend school' : 'Reactivate school'} />}
          {org.kind !== 'first_party' && <div className="flex flex-wrap gap-3">
            <p className="w-full">Current commission {(rates[org.id]?.rate_bps ?? 0) / 100}% · {rates[org.id]?.override ? 'School override' : 'Platform default'}</p>
            <CommandForm inline domain="billing" op="rate" to={path} values={{ organization_id: org.id }} submit="Set school commission">
              <Field label="Commission override (%)" name="percentage" required type="number" min="0" max="100" step="0.01" />
            </CommandForm>
            <CommandForm inline domain="billing" op="rate" to={path} values={{ organization_id: org.id }} submit="Use default rate" />
          </div>}
        </div>
      </details>)}
    </Section>
    <Section title="Platform pricing">
      <p>Current annual price {billing?.plan ? priceText(billing.plan.price_minor) : 'not set'} · Default commission {(billing?.rate_bps ?? 0) / 100}%</p>
      <CommandForm inline domain="billing" op="plan" to={path} submit="Save annual price">
        <Field label="Annual subscription (₹)" name="price" required type="number" min="0" max="1000000" step="0.01" />
      </CommandForm>
      <CommandForm inline domain="billing" op="rate" to={path} submit="Save default commission">
        <Field label="Default commission (%)" name="percentage" required type="number" min="0" max="100" step="0.01" />
      </CommandForm>
    </Section>
    <Section title="Course template library">
      <CommandForm domain="class" op="template" to={path} submit="Publish template">
        <Field label="Template title" name="title" required maxLength={160} />
        <TextField label="Curriculum summary" name="summary" required maxLength={3000} />
      </CommandForm>
      {templates.map(template => <details key={template.id} className="rounded-xl border border-border p-3">
        <summary className="cursor-pointer">{template.title}{template.archived_at ? ' · Archived' : ''}</summary>
        {!template.archived_at && <div className="mt-3 grid gap-3">
          <CommandForm domain="class" op="template" to={path} values={{ template_id: template.id }} submit="Publish new version">
            <TextField label="Revised curriculum summary" name="summary" required maxLength={3000} />
          </CommandForm>
          <CommandForm inline domain="class" op="archive_template" to={path} values={{ template_id: template.id }} submit="Archive template" />
        </div>}
      </details>)}
    </Section>
    <Section title="Support">{support.length ? support.map(item => <div key={item.id} className="grid gap-2 border-b border-border pb-3">
      <p>{item.message}</p><Status>{item.status}</Status>
      {item.answer && <p>{item.answer}</p>}
      {item.status === 'open' && <CommandForm domain="class" op="support_resolve" to={path} values={{ id: item.id }} submit="Reply and resolve">
        <TextField label="Reply to the family" name="message" required maxLength={2000} />
      </CommandForm>}
    </div>) : <p>No support cases.</p>}</Section>
    <Section title="Audit trail"><ul className="grid gap-2">{data.audit.map(event => <li key={event.id}>{event.action} · {event.reason}</li>)}</ul></Section>
  </div>;
}
