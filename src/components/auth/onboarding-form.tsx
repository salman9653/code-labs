import { authApi } from '@/features/auth/paths';
import { phoneCountries } from '@/lib/phone-number';
import { OnboardingFields } from './onboarding-fields';
import './onboarding-form.css';

export function OnboardingForm({ askForName }: { askForName: boolean }) {
  return (
    <form method="post" action={authApi.completeProfile} className="account-form">
      <OnboardingFields countries={phoneCountries} askForName={askForName} />
      <button type="submit">Continue to dashboard →</button>
    </form>
  );
}
