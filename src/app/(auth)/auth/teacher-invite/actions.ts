'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createTeacherInviteClient } from '@/lib/supabase/admin';
import { isTeacherInviteToken } from '@/lib/supabase/teacher-invite-token';

const invitePath = '/auth/teacher-invite';

export async function acceptTeacherInvite(form: FormData) {
  const token = form.get('token_hash');
  if (!isTeacherInviteToken(token)) redirect(invitePath + '?error=invalid');

  const admin = createTeacherInviteClient();
  if (!admin) redirect(invitePath + '?error=unavailable');
  const client = await createClient();
  const { data, error } = await client.auth.verifyOtp({ token_hash: token, type: 'invite' });
  if (error || !data.session || !data.user?.email) redirect(invitePath + '?error=invalid');

  const { data: verified } = await client.auth.getClaims(data.session.access_token);
  const sessionId = verified?.claims.session_id;
  if (typeof sessionId !== 'string' || verified?.claims.sub !== data.user.id) {
    redirect(invitePath + '?error=invalid');
  }

  const { data: accepted, error: recordError } = await admin.client.rpc('record_teacher_invite_acceptance', {
    invite_email: data.user.email.toLowerCase(),
    account_id: data.user.id,
    session_id: sessionId,
  });
  if (recordError || !accepted) redirect(invitePath + '?error=unavailable');

  redirect(invitePath);
}

export async function activateTeacher(form: FormData) {
  const admin = createTeacherInviteClient();
  if (!admin) redirect(invitePath + '?error=unavailable');

  const client = await createClient();
  const { data: verified, error: claimsError } = await client.auth.getClaims();
  const accountId = verified?.claims.sub;
  const sessionId = verified?.claims.session_id;
  if (claimsError || !accountId || typeof sessionId !== 'string') redirect(invitePath + '?error=invalid');

  const { data: teacher, error: teacherError } = await admin.client.from('teachers')
    .select('profile_id, activation_session_id')
    .eq('invited_auth_user_id', accountId)
    .maybeSingle();
  if (teacherError || !teacher) redirect(invitePath + '?error=unavailable');
  if (teacher.profile_id === accountId) redirect('/dashboard');
  if (teacher.activation_session_id !== sessionId) redirect(invitePath + '?error=invalid');

  const password = String(form.get('password') ?? '');
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    redirect(invitePath + '?error=password');
  }

  const { error } = await client.auth.updateUser({ password });
  // A retry may find that the password was already set in the verified session.
  if (error && error.code !== 'same_password') redirect(invitePath + '?error=password');
  const { error: signOutError } = await client.auth.signOut({ scope: 'others' });
  if (signOutError) redirect(invitePath + '?error=activation');

  const { data: activated, error: activateError } = await admin.client.rpc('activate_teacher', {
    account_id: accountId,
    session_id: sessionId,
  });
  if (activateError || !activated) redirect(invitePath + '?error=activation');

  revalidatePath('/dashboard/teachers');
  redirect('/dashboard');
}
