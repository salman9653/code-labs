import type { ReactNode } from 'react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';

export default function SchoolLayout({ children }: { children: ReactNode }) {
  return <DashboardShell scope={{ role: 'school' }}>{children}</DashboardShell>;
}
