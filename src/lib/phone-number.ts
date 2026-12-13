import parsePhoneNumber, { getCountries, getCountryCallingCode, isSupportedCountry } from 'libphonenumber-js';

export type PhoneCountryOption = { country: string; callingCode: string };

export const phoneCountries: PhoneCountryOption[] = getCountries().sort().map((country) => ({
  country,
  callingCode: getCountryCallingCode(country),
}));

export function normalizePhoneNumber(value: string, country: string) {
  if (!value || value.length > 40 || !isSupportedCountry(country)) return null;

  const phone = parsePhoneNumber(value, { defaultCountry: country, extract: false });
  if (!phone?.isValid() || phone.ext || phone.countryCallingCode !== getCountryCallingCode(country)) return null;

  return /^\+[1-9]\d{7,14}$/.test(phone.number) ? phone.number : null;
}
