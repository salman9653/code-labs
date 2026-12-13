import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CommandForm, Notices, Section, priceText, timeText, type Messages } from '@/features/workspaces/forms';
import { getWorkspace, readData, type Billing } from '@/features/workspaces/server';

export const instant = false;
export const metadata = { title: 'School subscription checkout | Code Labs' };

export default async function SchoolBilling({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Messages> }) {
  const [{ slug }, work, messages] = await Promise.all([params, getWorkspace(), searchParams]);
  const school = work.memberships.find(m => m.role === 'school_admin' && m.organization?.slug === slug)?.organization;
  if (!school || school.kind !== 'school') notFound();
  const back = '/dashboard/schools/' + slug;
  const billing = await readData<Billing | null>(work.client.rpc('billing_summary', { school: school.id }), null);
  return <div className="grid max-w-2xl gap-5">
    <Link href={back} className="underline underline-offset-4">Back to {school.name}</Link>
    <h1 className="font-heading text-4xl">Annual school subscription</h1>
    <Notices {...messages} />
    <Section title="Subscription term">
      {billing?.terms.length ? <ul className="space-y-2">{billing.terms.map(term => <li key={term.id}>
        {timeText(term.starts_at)} to {timeText(term.ends_at)}
      </li>)}</ul> : <p>No annual term has been purchased.</p>}
    </Section>
    <Section title="Checkout">
      {billing?.plan && <p className="text-xl font-bold">{priceText(billing.plan.price_minor)} per year</p>}
      <p>Test checkout. No money will be collected.</p>
      {school.status !== 'active' ? <p>Code Labs approval is required before buying a term.</p> :
        billing?.simulated && billing.plan ? <CommandForm domain="billing" op="subscribe" to={back + '/billing'} submit="Pay (test)"
          values={{ organization_id: school.id, plan_id: billing.plan.id, expected_minor: billing.plan.price_minor, request_id: randomUUID() }} /> :
        <p>{billing?.plan ? 'Test checkout is disabled in this environment.' : 'Code Labs has not set the annual price yet.'}</p>}
    </Section>
  </div>;
}
