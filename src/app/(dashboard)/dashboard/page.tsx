import { redirect } from 'next/navigation';
import type { Messages } from '@/features/workspaces/forms';
import { dashboardDestination } from '@/features/workspaces/navigation';
import { getWorkspace } from '@/features/workspaces/server';
import { PublicFrame } from '@/features/workspaces/public-frame';

export const instant = false;

export default async function Dashboard({ searchParams }: { searchParams: Promise<Messages> }) {
  const [work, { notice, error }] = await Promise.all([getWorkspace(), searchParams]);
  const destination = dashboardDestination(work);
  if (!destination) return <PublicFrame title="No dashboard access">
    <p>This account has no active workspace role.</p>
  </PublicFrame>;
  const query = new URLSearchParams();
  if (typeof notice === 'string') query.set('notice', notice);
  if (typeof error === 'string') query.set('error', error);
  redirect(query.size ? destination + '?' + query.toString() : destination);
}
