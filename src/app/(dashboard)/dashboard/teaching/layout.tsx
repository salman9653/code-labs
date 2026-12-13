import type { ReactNode } from 'react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';

export default function TeachingLayout({ children }: { children: ReactNode }) {
  return <DashboardShell scope={{ role: 'teaching' }}>{children}</DashboardShell>;
}
