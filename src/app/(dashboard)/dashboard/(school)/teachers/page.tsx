import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { AddTeacherDialog } from '@/components/dashboard/teacher-form';
import { TeacherTable, type TeacherListRow } from '@/components/dashboard/teacher-table';
import { phoneCountries } from '@/lib/phone-number';
import { teacherInviteConfig } from '@/lib/supabase/admin';
import { getDashboardAccount } from '@/lib/supabase/dashboard-account';

export const metadata: Metadata = { title: 'Teachers | Code Labs' };
export const instant = false;

export default async function TeachersPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const account = await getDashboardAccount();
  if (account.kind === 'guest') redirect('/login');
  if (account.kind === 'incomplete') redirect('/signup');
  if (account.kind === 'error') redirect('/dashboard');
  if (!account.canManageTeachers) notFound();

  const { notice } = await searchParams;
  const { data, error } = await account.client.from('teachers')
    .select('id, email, pending_display_name, pending_phone_number, profile_id, invited_at, invite_accepted_at, profile:profiles!teachers_profile_id_fkey(display_name, phone_number)')
    .order('created_at', { ascending: false })
    .overrideTypes<TeacherListRow[], { merge: false }>();
  const canCreateInvites = Boolean(teacherInviteConfig());

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-4xl font-medium tracking-tight sm:text-5xl">Teachers</h1>
          <p className="mt-2 text-[var(--landing-muted)]">Add teachers and share their activation links.</p>
        </div>
        <AddTeacherDialog countries={phoneCountries} />
      </div>

      {notice === 'added' && (
        <p role="status" className="mb-5 rounded-xl border border-border bg-muted p-3 text-sm">
          Teacher saved. Open Invite from the table to share their activation link.
        </p>
      )}

      {error ? (
        <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/10 p-4 text-destructive">
          Couldn’t load the teachers. Refresh the page to try again.
        </p>
      ) : (
        <TeacherTable teachers={data ?? []} canCreateInvites={canCreateInvites} />
      )}
    </>
  );
}
