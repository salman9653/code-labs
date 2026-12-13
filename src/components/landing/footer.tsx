import Link from 'next/link';
import { Brand } from './brand';
import { siteLinks } from './site-links';

export function Footer() {
  return <footer className="footer shell">
    <Brand href="/" />
    <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm font-bold">
      {siteLinks.map(({ href, label }) => <Link key={href} className="py-2" href={href}>{label}</Link>)}
    </nav>
  </footer>;
}
