'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { siteLinks } from './site-links';

export function NavigationLinks({ pathname }: { pathname?: string }) {
  return siteLinks.map(({ href, label }) => (
    <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}
      onClick={event => event.currentTarget.closest('details')?.removeAttribute('open')}>
      {label}
    </Link>
  ));
}

export function ActiveNavigationLinks() {
  return <NavigationLinks pathname={usePathname()} />;
}
