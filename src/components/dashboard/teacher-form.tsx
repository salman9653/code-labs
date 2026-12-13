'use client';

import { useActionState, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { UserRoundPlus, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { addTeacher } from '@/app/(dashboard)/dashboard/(school)/teachers/actions';
import { Button } from '@/components/ui/button';
import { PhoneField } from '@/components/ui/phone-field';
import type { PhoneCountryOption } from '@/lib/phone-number';

const fields = [
  { name: 'name', label: 'Full name', type: 'text', autoComplete: 'name', maxLength: 100 },
  { name: 'email', label: 'Email address', type: 'email', autoComplete: 'email', maxLength: 254 },
] as const;

export function AddTeacherDialog({ countries }: { countries: PhoneCountryOption[] }) {
  const open = useSearchParams().get('add') === '1';

  function changeOpen(nextOpen: boolean) {
    const url = new URL(window.location.href);
    if (nextOpen) {
      url.searchParams.set('add', '1');
    } else {
      url.searchParams.delete('add');
    }
    window.history.replaceState(null, '', url);
  }

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger asChild>
        <Button type="button" className="h-11 gap-2 px-4">
          <UserRoundPlus aria-hidden="true" />
          Add teacher
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-popover p-5 text-popover-foreground shadow-xl sm:p-6 motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0 motion-safe:data-[state=open]:zoom-in-95"
        >
          <Dialog.Title className="pr-12 font-heading text-2xl font-medium tracking-normal">Add teacher</Dialog.Title>
          <TeacherForm countries={countries} />
          <Dialog.Close asChild>
            <Button type="button" size="icon" variant="ghost" aria-label="Close add teacher dialog" className="absolute top-2 right-2 size-11">
              <X aria-hidden="true" />
            </Button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function TeacherForm({ countries }: { countries: PhoneCountryOption[] }) {
  const [state, action, pending] = useActionState(addTeacher, {});
  const [values, setValues] = useState({ name: '', email: '' });

  // A returned validation error can reset the native country selector.
  return (
    <form action={action} onReset={(event) => event.preventDefault()} className="mt-5 space-y-4">
      {fields.map(({ name, label, type, autoComplete, maxLength }) => (
        <div key={name} className="min-w-0">
          <label className="mb-1.5 block text-sm font-bold" htmlFor={`teacher-${name}`}>{label}</label>
          <input
            id={`teacher-${name}`}
            className="h-11 w-full rounded-lg border border-input bg-background px-3 text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            name={name}
            type={type}
            autoComplete={autoComplete}
            required
            maxLength={maxLength}
            value={values[name]}
            onChange={(event) => setValues({ ...values, [name]: event.target.value })}
          />
        </div>
      ))}
      <PhoneField countries={countries} />

      {state.error && <p role="alert" className="text-sm font-bold text-destructive">{state.error}</p>}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Dialog.Close asChild>
          <Button type="button" variant="ghost" className="h-11 px-4">Cancel</Button>
        </Dialog.Close>
        <Button type="submit" disabled={pending} className="h-11 px-4">{pending ? 'Saving…' : 'Save teacher'}</Button>
      </div>
    </form>
  );
}
