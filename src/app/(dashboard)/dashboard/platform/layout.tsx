import type { ReactNode } from 'react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';

export default function PlatformLayout({ children }: { children: ReactNode }) {
  return <DashboardShell scope={{ role: 'platform' }}>{children}</DashboardShell>;
}
