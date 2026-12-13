import type { ReactNode } from 'react';
import { Footer } from '@/components/landing/footer';
import { Header } from '@/components/landing/header';

export default function LandingLayout({ children }: { children: ReactNode }) {
  return <>
    <a className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-40 focus:rounded-lg focus:bg-card focus:p-3" href="#main-content">Skip to content</a>
    <Header />
    <main id="main-content" tabIndex={-1}>{children}</main>
    <Footer />
  </>;
}
