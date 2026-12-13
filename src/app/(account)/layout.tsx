import type { ReactNode } from 'react';

export default function AccountLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)]">{children}</div>;
}
