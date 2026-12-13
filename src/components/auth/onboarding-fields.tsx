import { PhoneField } from '@/components/ui/phone-field';
import type { PhoneCountryOption } from '@/lib/phone-number';

export function OnboardingFields({ countries, askForName }: { countries: PhoneCountryOption[]; askForName: boolean }) {
  return (
    <>
      <input type="hidden" name="role" value="parent" />
      {askForName && (
        <label>
          Your name
          <input name="display_name" autoComplete="name" required maxLength={100} />
        </label>
      )}
      <PhoneField countries={countries} required />
    </>
  );
}
