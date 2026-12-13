'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Compass, GraduationCap, LayoutDashboard, Menu, Presentation, School, ShieldCheck, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { Brand } from '@/components/landing/brand';
import { Button } from '@/components/ui/button';
import type { DashboardLink } from '@/features/workspaces/navigation';

type DashboardNavigationProps = { links: DashboardLink[] };

const icons = {
  overview: LayoutDashboard,
  teachers: GraduationCap,
  platform: ShieldCheck,
  school: School,
  teaching: Presentation,
  explore: Compass,
};

export function DashboardNavigation({ links, inDrawer = false }: DashboardNavigationProps & { inDrawer?: boolean }) {
  const pathname = usePathname();
  const activeHref = links.reduce((active, { href }) => (
    (pathname === href || pathname?.startsWith(href + '/')) && href.length > active.length ? href : active
  ), '');

  return (
    <nav aria-label="Dashboard navigation" className="space-y-1">
      {links.map(({ href, label, icon }) => {
        const Icon = icons[icon];
        const link = (
          <Link
            key={href}
            href={href}
            aria-current={activeHref === href ? (pathname === href ? 'page' : 'location') : undefined}
            className="flex min-h-11 items-center gap-3 rounded-xl px-3 font-bold hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 aria-[current]:bg-[#e3edda] aria-[current]:text-[#2b432a] dark:aria-[current]:bg-[#304632] dark:aria-[current]:text-[#def1d1]"
          >
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            <span className="min-w-0 wrap-break-word">{label}</span>
          </Link>
        );
        return inDrawer ? <Dialog.Close key={href} asChild>{link}</Dialog.Close> : link;
      })}
    </nav>
  );
}

export function DashboardMobileMenu({ children, homeHref, ...nav }: DashboardNavigationProps & { children: ReactNode; homeHref: string }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <Button type="button" variant="ghost" size="icon" className="size-11 lg:hidden" aria-label="Open dashboard menu">
          <Menu aria-hidden="true" />
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/45" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 left-0 z-50 flex w-[min(85vw,19rem)] flex-col gap-7 overflow-y-auto border-r border-border bg-[var(--paper)] p-5 text-[var(--ink)] shadow-xl motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:slide-in-from-left motion-safe:data-[state=closed]:animate-out motion-safe:data-[state=closed]:slide-out-to-left"
        >
          <div className="flex items-center justify-between gap-2">
            <Dialog.Title className="sr-only">Dashboard menu</Dialog.Title>
            <Brand href={homeHref} />
            <Dialog.Close asChild>
              <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Close dashboard menu">
                <X aria-hidden="true" />
              </Button>
            </Dialog.Close>
          </div>
          <DashboardNavigation {...nav} inDrawer />
          <div className="mt-auto border-t border-border pt-4">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
