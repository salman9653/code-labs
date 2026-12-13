import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowDown, ArrowRight, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import styles from './landing-page.module.css';

export function LandingContent({ children }: { children: ReactNode }) {
  return <div className="shell grid scroll-mt-36 gap-[clamp(3.5rem,7.5vw,7rem)] pt-[clamp(1rem,3.2vw,2.75rem)] pb-[clamp(3.5rem,7.5vw,7rem)]">{children}</div>;
}

export function LandingHero({ audience, title, description, children, aside, tone }: {
  audience?: string; title: ReactNode; description: string; children: ReactNode; aside?: ReactNode; tone?: 'parents' | 'schools';
}) {
  return <section aria-labelledby="page-title" className={`grid min-w-0 items-center gap-[clamp(1.75rem,4vw,4rem)] ${aside ? styles.heroWithAside : styles.hero}`} data-tone={tone}>
    <div className={`grid min-w-0 justify-items-start gap-[1.15rem] ${styles.heroCopy}`}>
      {audience && <p className={styles.audience}>{audience}</p>}
      <h1 id="page-title">{title}</h1>
      <p className={styles.heroDescription}>{description}</p>
      {children}
    </div>
    {aside}
  </section>;
}

export function ParentActions() {
  return <div className="flex flex-wrap gap-3">
    <Button asChild size="lg" className="min-h-12 rounded-full px-5"><Link href="/explore">Explore courses <ArrowRight aria-hidden="true" /></Link></Button>
    <Button asChild size="lg" variant="outline" className="min-h-12 rounded-full px-5"><Link href="/signup">Create an account</Link></Button>
  </div>;
}

export function LandingGuide({ illustration, links }: {
  illustration: { src: string; width: number; height: number };
  links: { href: string; label: string }[];
}) {
  return <div className={`grid content-center gap-[1.15rem] ${styles.heroGuide}`}>
    <Image {...illustration} alt="" className={styles.guideArt} unoptimized />
    <nav aria-label="On this page" className={styles.jumpLinks}>
      {links.map(({ href, label }) => <a key={href} href={href}>
        {label}<ArrowDown aria-hidden="true" className="size-4 shrink-0" />
      </a>)}
    </nav>
  </div>;
}

export function LandingSection({ id, title, description, children }: {
  id: string; title: string; description?: string; children: ReactNode;
}) {
  return <section aria-labelledby={id} className={styles.section}>
    <div className={`grid max-w-[64ch] gap-[.65rem] ${styles.intro}`}>
      <h2 id={id}>{title}</h2>
      {description && <p>{description}</p>}
    </div>
    {children}
  </section>;
}

export function LandingSteps({ items }: { items: { title: string; text: string }[] }) {
  return <ol className={styles.steps}>
    {items.map((item, index) => <li key={item.title}>
      <details open={index === 0}>
        <summary>
          <span className={styles.stepNumber} aria-hidden="true">{index + 1}</span>
          <span>{item.title}</span>
          <Plus className={styles.stepToggle} aria-hidden="true" />
        </summary>
        <p>{item.text}</p>
      </details>
    </li>)}
  </ol>;
}
