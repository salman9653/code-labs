import type { Metadata } from 'next';
import { LandingGuide, LandingHero, LandingContent, LandingSection, LandingSteps, ParentActions } from '@/components/landing/landing-page';
import { Journey } from '@/components/landing/journey';

export const metadata: Metadata = {
  title: 'Code Labs for Parents and Students',
  description: 'Find a coding class, connect to your school’s program, and keep track of each learner’s upcoming classes.',
};

const steps = [
  { title: 'Find a course', text: 'Browse public classes from Code Labs and participating schools. Compare topics, schedules, and available seats.' },
  { title: 'Connect to your school', text: 'If your school gave you a signup link, open it and verify the guardian email on the school roster to connect your learner.' },
  { title: 'Manage your learners’ classes', text: 'Manage enrollments, upcoming classes, and teacher feedback from your parent account. You can also invite a learner you manage to activate their student login.' },
];

export default function ParentsLanding() {
  return <LandingContent>
    <LandingHero audience="For parents and students" tone="parents" title={<>Find a course that fits <em>your learner.</em></>}
      description="Explore public coding courses or join your school’s program. Manage your learners’ enrollments and class schedules in one place."
      aside={<LandingGuide illustration={{ src: '/landing/undraw-learning.svg', width: 394, height: 800 }}
        links={[{ href: '#parent-steps', label: 'How to get started' }, { href: '#learning-journey', label: 'Explore the learning journey' }]} />}>
      <ParentActions />
    </LandingHero>
    <LandingSection id="parent-steps" title="How to get started">
      <LandingSteps items={steps} />
    </LandingSection>
    <Journey />
  </LandingContent>;
}
