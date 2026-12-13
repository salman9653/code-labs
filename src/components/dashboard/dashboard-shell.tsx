import type { ReactNode } from 'react';
import { ThemeSelector } from '@/app/theme-selector';
import { ProfileMenu } from '@/components/account/profile-menu';
import { Brand } from '@/components/landing/brand';
import { dashboardLinks, type DashboardScope } from '@/features/workspaces/navigation';
import { getWorkspace, readData } from '@/features/workspaces/server';
import { DashboardMobileMenu, DashboardNavigation } from './dashboard-navigation';

export async function DashboardShell({ children, scope }: { children: ReactNode; scope: DashboardScope }) {
  const { profile, claims, memberships, client } = await getWorkspace();
  const canManageTeachers = scope.role === 'school'
    && memberships.some(m => m.role === 'school_admin' && m.organization.kind === 'first_party')
    && await readData<boolean>(client.rpc('can_manage_first_party_teachers'), false);
  const links = dashboardLinks(scope, memberships, canManageTeachers);
  const homeHref = links[0]?.href ?? '/dashboard';
  const email = typeof claims.email === 'string' ? claims.email : '';
  const name = profile?.display_name.trim() || email.split('@')[0] || 'Your account';
  const account = <ProfileMenu name={name} email={email} variant="sidebar" />;

  return (
    <div className={`min-h-dvh bg-[var(--paper)] text-[var(--ink)] lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] ${scope.role === 'family' ? 'family-workspace' : ''}`}>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-8 border-r border-border bg-[#f5f7f1] p-5 lg:flex dark:bg-[#1d261e]">
        <Brand href={homeHref} />
        <div className="min-h-0 flex-1 overflow-y-auto px-1"><DashboardNavigation links={links} /></div>
        <div className="border-t border-border pt-4">{account}</div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex min-h-17 items-center justify-between gap-4 border-b border-border bg-[var(--paper)] px-4 sm:px-7">
          <div className="flex min-w-0 items-center gap-2">
            <DashboardMobileMenu links={links} homeHref={homeHref}>{account}</DashboardMobileMenu>
            <span className="font-bold">Dashboard</span>
          </div>
          <ThemeSelector />
        </header>
        <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-12">{children}</main>
      </div>
    </div>
  );
}
