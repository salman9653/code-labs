import { Suspense } from 'react';
import { ThemeSelector } from '@/app/theme-selector';
import { Brand } from './brand';
import { LandingAccount } from './landing-account';
import { ActiveNavigationLinks, NavigationLinks } from './navigation-links';
import { StickyHeader } from './sticky-header';
import styles from '@/components/account/profile-menu.module.css';

export function Header() {
  return <StickyHeader>
    <Brand href="/" />
    <nav aria-label="Main navigation"><Suspense fallback={<NavigationLinks />}><ActiveNavigationLinks /></Suspense></nav>
    <div className="nav-actions">
      <ThemeSelector />
      <Suspense fallback={<span className={styles.placeholder} aria-hidden="true" />}>
        <LandingAccount />
      </Suspense>
      <details className="mobile-menu"><summary aria-label="Site navigation">☰</summary><nav aria-label="Mobile navigation">
        <Suspense fallback={<NavigationLinks />}><ActiveNavigationLinks /></Suspense>
      </nav></details>
    </div>
  </StickyHeader>;
}
