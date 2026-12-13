import { notFound, redirect } from 'next/navigation';
import { getWorkspace } from '@/features/workspaces/server';

export const instant = false;

export default async function FormerTeachersPage() {
  const { memberships } = await getWorkspace();
  const school = memberships.find(({ organization, role }) =>
    role === 'school_admin' && organization.kind === 'first_party');
  if (!school) notFound();
  redirect(`/dashboard/schools/${school.organization.slug}#staff`);
}
