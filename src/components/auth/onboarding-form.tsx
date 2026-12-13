import { authApi } from '@/features/auth/paths';
import { phoneCountries } from '@/lib/phone-number';
import { OnboardingFields } from './onboarding-fields';
import { AuthForm, AuthSubmit } from './auth-form';
import './onboarding-form.css';

export function OnboardingForm({ askForName, next, errorField }: { askForName: boolean; next?: string; errorField?: 'name' | 'phone' }) {
  return (
    <AuthForm action={authApi.completeProfile} className="account-form">
      {next && <input type="hidden" name="next" value={next} />}
      <OnboardingFields countries={phoneCountries} askForName={askForName} errorField={errorField} />
      <AuthSubmit pendingLabel="Saving profile…">{next ? 'Continue' : 'Continue to dashboard'}</AuthSubmit>
    </AuthForm>
  );
}
