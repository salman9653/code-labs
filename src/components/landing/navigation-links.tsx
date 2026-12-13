'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const siteLinks = [
  { href: '/explore', label: 'Explore courses' },
  { href: '/parents', label: 'For parents' },
  { href: '/schools', label: 'For schools' },
] as const;

export function NavigationLinks({ pathname, className }: { pathname?: string; className?: string }) {
  return siteLinks.map(({ href, label }) => (
    <Link key={href} className={className} href={href} aria-current={pathname === href ? 'page' : undefined}
      onClick={event => event.currentTarget.closest('details')?.removeAttribute('open')}>
      {label}
    </Link>
  ));
}

export function ActiveNavigationLinks() {
  return <NavigationLinks pathname={usePathname()} />;
}
