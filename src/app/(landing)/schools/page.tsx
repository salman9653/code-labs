import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LandingGuide, LandingHero, LandingContent, LandingSection, LandingSteps } from '@/components/landing/landing-page';

export const metadata: Metadata = {
  title: 'Code Labs for Schools',
  description: 'Set up a school workspace, manage coding courses and batches, and invite parents to your school’s program.',
};

const steps = [
  { title: 'Create and verify your school', text: 'Set up your workspace, add your branding, and submit your school for Code Labs review.' },
  { title: 'Invite teachers and plan classes', text: 'Write your own courses or adopt a Code Labs curriculum template. Set the course fee, schedule batches, and assign teachers.' },
  { title: 'Publish courses and invite parents', text: 'Publish school-only classes for verified learners or list public classes in Explore. Share your school signup link so guardians can connect using the email on your roster.' },
];

export default function SchoolsLanding() {
  return <LandingContent>
    <LandingHero audience="For schools" tone="schools" title={<>Run your school’s <em>coding program.</em></>}
      description="Give your team one place to organize courses, schedule lessons, and manage enrollments. Your school decides who can join each class."
      aside={<LandingGuide illustration={{ src: '/landing/undraw-educator.svg', width: 851, height: 557 }}
        links={[{ href: '#school-setup', label: 'School setup' }, { href: '#subscription', label: 'Annual subscription' }]} />}>
      <Button asChild size="lg" className="min-h-12"><Link href="/signup/school">Create school workspace <ArrowRight aria-hidden="true" /></Link></Button>
    </LandingHero>
    <LandingSection id="school-setup" title="From setup to your first batch">
      <LandingSteps items={steps} />
    </LandingSection>
    <LandingSection id="subscription" title="An annual school subscription"
      description="Manage your school workspace, teachers, course catalog, and batches on an annual plan. You’ll see the current price in your workspace during setup, before you choose to subscribe.">
      <div className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:p-7">
        <p>School review is required before publishing. During the pilot, schools can try subscription checkout without making a payment.</p>
        <Button asChild variant="outline" className="min-h-11 justify-self-start"><Link href="/signup/school">Start school setup <ArrowRight aria-hidden="true" /></Link></Button>
      </div>
    </LandingSection>
  </LandingContent>;
}
