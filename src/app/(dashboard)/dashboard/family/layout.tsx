import type { ReactNode } from 'react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { getFamilyDashboard, requireFamilyWorkspace } from '@/features/workspaces/server';

export default async function FamilyLayout({ children }: { children: ReactNode }) {
  const { client } = await requireFamilyWorkspace();
  const { schools } = await getFamilyDashboard(client);
  return <DashboardShell scope={{ role: 'family', schools }}>{children}</DashboardShell>;
}
