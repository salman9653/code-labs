import { Button } from '@/components/ui/button';
import { authApi } from '@/features/auth/paths';
import { Field } from './forms';

export function MailboxContextFields({ kind, target, path }: { kind: 'school' | 'invite'; target: string; path: string }) {
  return <>
    <input type="hidden" name="kind" value={kind} />
    <input type="hidden" name="target" value={target} />
    <input type="hidden" name="path" value={path} />
  </>;
}

export function MailboxForm({ kind, target, path }: { kind: 'school' | 'invite'; target: string; path: string }) {
  const label = kind === 'school' ? 'Guardian email on the school roster' : 'Email the invitation was sent to';
  const context = { kind, target, path };
  return <div className="grid gap-6 md:grid-cols-2">
    <form method="post" action={authApi.sendInvitationCode} className="grid content-start gap-3">
      <MailboxContextFields {...context} />
      <Field label={label} name="email" type="email" autoComplete="email" required />
      <Button className="justify-self-start" type="submit" variant="outline">Send verification code</Button>
    </form>
    <form method="post" action={authApi.verifyInvitationCode} className="grid gap-3">
      <MailboxContextFields {...context} />
      <Field label={label} name="email" type="email" autoComplete="email" required />
      <Field label="Six-digit email code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required />
      {kind === 'invite' && <Field label="Your name" name="display_name" maxLength={100} required autoComplete="name" />}
      <Button className="justify-self-start" type="submit">{kind === 'invite' ? 'Accept invitation' : 'Verify email'}</Button>
    </form>
  </div>;
}
