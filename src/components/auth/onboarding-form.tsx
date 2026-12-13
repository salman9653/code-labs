import { completeProfile } from '@/features/auth/actions';
import { phoneCountries } from '@/lib/phone-number';
import { OnboardingFields } from './onboarding-fields';

export function OnboardingForm({ askForName }: { askForName: boolean }) {
  return (
    <form action={completeProfile} className="account-form">
      <OnboardingFields countries={phoneCountries} askForName={askForName} />
      <button type="submit">Continue to dashboard →</button>
    </form>
  );
}
