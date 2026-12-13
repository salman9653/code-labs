import { LandingSection } from './landing-page';
import { JourneyTabs } from './journey-tabs';

export function Journey() {
  return <LandingSection id="learning-journey" title="From first blocks to full projects" description="These planned workspaces show how the learning journey can grow. Class levels suggest a starting point, and each course template determines which workspaces it includes.">
    <JourneyTabs />
  </LandingSection>;
}
