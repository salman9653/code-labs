'use client';

import { useSyncExternalStore } from 'react';
import { useTheme } from 'next-themes';

const subscribe = () => () => {};

export function ThemeSelector() {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const { theme, setTheme } = useTheme();
  const current = mounted && (theme === 'light' || theme === 'dark') ? theme : 'system';
  const next = current === 'light' ? 'dark' : current === 'dark' ? 'system' : 'light';
  const label = `Theme: ${current}. Switch to ${next} mode`;

  return <button type="button" className="theme-selector" aria-label={mounted ? label : 'Color theme'} title={mounted ? label : 'Color theme'} disabled={!mounted} onClick={() => setTheme(next)}>
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {current === 'light' ? <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></> : current === 'dark' ? <path d="M20.9 13A8.5 8.5 0 0 1 11 3.1 8.5 8.5 0 1 0 20.9 13Z"/> : <><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/></>}
    </svg>
  </button>;
}
