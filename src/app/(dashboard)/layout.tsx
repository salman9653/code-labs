import type { ReactNode } from 'react';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)]">{children}</div>;
}
