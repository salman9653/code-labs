import type { Metadata } from 'next';
import { io } from 'next/cache';
import { TeacherInviteView } from '@/components/auth/teacher-invite-view';
import { createClient } from '@/lib/supabase/server';
import { createTeacherInviteClient } from '@/lib/supabase/admin';
import { isTeacherInviteToken } from '@/lib/supabase/teacher-invite-token';

export const metadata: Metadata = {
  title: 'Teacher invitation | Code Labs',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};
export const instant = false;

const inviteErrors: Record<string, string> = {
  invalid: 'This invitation is invalid or has expired. Ask your administrator for a new invitation.',
  unavailable: 'This invitation could not be verified. Contact your Code Labs administrator.',
  password: 'Choose a password with at least 8 characters that meets the site’s password requirements.',
  activation: 'We couldn’t finish setting up your account. Try again or contact your administrator.',
};

export default async function TeacherInvitePage({ searchParams }: { searchParams: Promise<{ token_hash?: string | string[]; error?: string }> }) {
  await io();
  const { token_hash: token, error } = await searchParams;
  const canAccept = isTeacherInviteToken(token);
  let canSetPassword = false;
  if (token === undefined) {
    const admin = createTeacherInviteClient();
    if (admin) {
      const client = await createClient();
      const { data } = await client.auth.getClaims();
      if (data?.claims.sub && typeof data.claims.session_id === 'string') {
        const { data: teacher } = await admin.client.from('teachers').select('id')
          .eq('invited_auth_user_id', data.claims.sub)
          .eq('activation_session_id', data.claims.session_id)
          .is('profile_id', null)
          .maybeSingle();
        canSetPassword = Boolean(teacher);
      }
    }
  }

  const message = error && Object.hasOwn(inviteErrors, error)
    ? inviteErrors[error]
    : token !== undefined && !canAccept ? inviteErrors.invalid : undefined;
  const state = canAccept ? { kind: 'accept', token } as const
    : canSetPassword ? { kind: 'password' } as const
      : { kind: 'link-required' } as const;
  return <TeacherInviteView state={state} message={message} />;
}
