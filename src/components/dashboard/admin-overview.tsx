import Link from 'next/link';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';

type AdminOverviewProps = {
  displayName: string;
  email?: string;
  phoneNumber: string | null;
};

export function AdminOverview({ displayName, email, phoneNumber }: AdminOverviewProps) {
  const accountDetails = [
    { label: 'Name', value: displayName },
    { label: 'Email', value: email },
    { label: 'Phone number', value: phoneNumber },
  ].filter(({ value }) => value);

  return (
    <>
      <div className="rounded-3xl border border-[#d3dfcc] bg-[#eaf2e2] p-6 sm:p-9 dark:border-[#405542] dark:bg-[#233326]">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-[#d8e7cf] px-3 py-1.5 text-sm font-bold text-[#2d482c] dark:bg-[#374e37] dark:text-[#e2f0d8]">
          <ShieldCheck aria-hidden="true" className="size-4" />
          Administrator
        </div>
        <h1 className="font-heading text-4xl font-medium tracking-tight sm:text-5xl">Admin overview</h1>
        <Button asChild className="mt-5 h-11 gap-2 px-4">
          <Link href="/dashboard/teachers">Manage teachers <ArrowRight aria-hidden="true" /></Link>
        </Button>
      </div>

      <section aria-labelledby="admin-account-heading" className="mt-6 rounded-2xl border border-border p-6 sm:p-7">
        <h2 id="admin-account-heading" className="font-heading text-2xl font-medium tracking-normal">Your account</h2>
        <dl className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
          {accountDetails.map(({ label, value }) => (
            <div key={label} className="min-w-0">
              <dt className="text-sm font-bold text-[var(--landing-muted)]">{label}</dt>
              <dd className="mt-1 [overflow-wrap:anywhere]">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
