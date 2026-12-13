'use client';

import { useId, useState } from 'react';
import type { PhoneCountryOption } from '@/lib/phone-number';

const controlClass = 'h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-foreground focus-visible:outline-2 focus-visible:outline-ring';

export function PhoneField({ countries, required = true, errorId }: { countries: PhoneCountryOption[]; required?: boolean; errorId?: string }) {
  const helpId = useId();
  const [country, setCountry] = useState('IN');
  const [number, setNumber] = useState('');

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,7rem)_minmax(0,1fr)] items-end gap-x-3 gap-y-2">
      <label className="grid min-w-0 gap-1.5 text-sm font-bold">
        Country code
        <select
          name="phone_country"
          autoComplete="tel-country-code"
          className={controlClass}
          value={country}
          onChange={(event) => setCountry(event.target.value)}
        >
          {countries.map(({ country, callingCode }) => (
            <option key={country} value={country}>{country} (+{callingCode})</option>
          ))}
        </select>
      </label>
      <label className="grid min-w-0 gap-1.5 text-sm font-bold">
        <span>Phone number{!required && <span className="font-semibold text-[var(--landing-muted)]"> (optional)</span>}</span>
        <input
          name="phone_number"
          type="tel"
          autoComplete="tel-national"
          className={controlClass}
          required={required}
          maxLength={40}
          aria-invalid={errorId ? true : undefined}
          aria-describedby={errorId ? `${helpId} ${errorId}` : helpId}
          value={number}
          onChange={(event) => setNumber(event.target.value)}
        />
      </label>
      <small id={helpId} className="col-span-2 text-sm text-[var(--landing-muted)]">Enter the number without the country code.</small>
    </div>
  );
}
