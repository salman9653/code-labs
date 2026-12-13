import { Brand } from './brand';
import { NavigationLinks } from './navigation-links';

export function Footer() {
  return <footer className="footer shell">
    <Brand href="/" />
    <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm font-bold">
      <NavigationLinks className="py-2" />
    </nav>
  </footer>;
}
