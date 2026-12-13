'use client';

import { createContext, useContext, useEffect, useState, type ComponentProps } from 'react';
import { Button } from '@/components/ui/button';

const Pending = createContext(false);

export function AuthForm({ children, ...props }: Omit<ComponentProps<'form'>, 'method' | 'action'> & { action: string }) {
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const reset = (event: PageTransitionEvent) => { if (event.persisted) setPending(false); };
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);
  return <Pending.Provider value={pending}>
    <form {...props} method="post" aria-busy={pending} onSubmit={event => {
      if (pending) event.preventDefault();
      else setPending(true);
    }}>{children}</form>
  </Pending.Provider>;
}

export function AuthSubmit({ children, pendingLabel, ...props }: ComponentProps<typeof Button> & { pendingLabel: string }) {
  const pending = useContext(Pending);
  return <Button {...props} type="submit" disabled={pending}>{pending ? pendingLabel : children}</Button>;
}
