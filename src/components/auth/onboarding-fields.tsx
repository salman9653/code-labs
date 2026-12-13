import { PhoneField } from '@/components/ui/phone-field';
import type { PhoneCountryOption } from '@/lib/phone-number';

export function OnboardingFields({ countries, askForName, errorField }: {
  countries: PhoneCountryOption[]; askForName: boolean; errorField?: 'name' | 'phone';
}) {
  return (
    <>
      <input type="hidden" name="role" value="parent" />
      {askForName && (
        <label>
          Your name
          <input name="display_name" autoComplete="name" required maxLength={100}
            aria-invalid={errorField === 'name' || undefined} aria-describedby={errorField === 'name' ? 'profile-error' : undefined} />
        </label>
      )}
      <PhoneField countries={countries} required errorId={errorField === 'phone' ? 'profile-error' : undefined} />
    </>
  );
}
