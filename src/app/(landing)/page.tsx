import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, School, UsersRound } from 'lucide-react';
import { LandingHero, LandingContent, LandingSection, ParentActions } from '@/components/landing/landing-page';
import { Journey } from '@/components/landing/journey';
import styles from '@/components/landing/landing-page.module.css';

export const metadata: Metadata = {
  title: 'Code Labs | Coding classes for kids',
  description: 'Explore coding courses for children from Code Labs and partner schools, and find a learning path for your child.',
};

export default function Home() {
  return <LandingContent>
    <LandingHero
      title={<>A coding journey that <em>grows with your child.</em></>}
      description="Find coding classes from Code Labs and partner schools. Give your child a place to start, then build towards stories, games, and projects of their own."
      aside={<div className={styles.heroPhoto}>
        <Image className={styles.photo} src="/landing/coding-club.webp" width={1440} height={1080}
          alt="Two learners collaborating at a laptop in a coding club" sizes="(max-width: 944px) 92vw, (max-width: 1440px) 47vw, 620px" preload />
      </div>}
    >
      <ParentActions />
    </LandingHero>
    <Journey />
    <LandingSection id="find-your-path" title="Get started with Code Labs">
      <div className="grid gap-4 md:grid-cols-2">
        <Link href="/parents" className={styles.audienceCard}>
          <UsersRound className="mt-1 size-5 shrink-0" aria-hidden="true" />
          <div><h3 className="text-lg font-extrabold">For parents</h3><p className="mt-1 text-muted-foreground">Browse public courses or connect to your school’s program.</p></div>
          <ArrowRight className="ml-auto mt-1 size-5 shrink-0" aria-hidden="true" />
        </Link>
        <Link href="/schools" className={styles.audienceCard}>
          <School className="mt-1 size-5 shrink-0" aria-hidden="true" />
          <div><h3 className="text-lg font-extrabold">For schools</h3><p className="mt-1 text-muted-foreground">Manage teachers, courses, batches, and enrollments in one workspace.</p></div>
          <ArrowRight className="ml-auto mt-1 size-5 shrink-0" aria-hidden="true" />
        </Link>
      </div>
    </LandingSection>
  </LandingContent>;
}
