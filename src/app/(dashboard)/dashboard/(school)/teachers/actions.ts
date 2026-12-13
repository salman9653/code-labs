'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { normalizePhoneNumber } from '@/lib/phone-number';
import { createTeacherInviteClient } from '@/lib/supabase/admin';
import { getDashboardAccount } from '@/lib/supabase/dashboard-account';
import { isTeacherInviteToken } from '@/lib/supabase/teacher-invite-token';

const teachersPath = '/dashboard/teachers';

export async function addTeacher(_previous: { error?: string }, data: FormData) {
  const account = await getDashboardAccount();
  if (account.kind !== 'account' || !account.canManageTeachers) {
    return { error: 'Only an administrator can add teachers.' };
  }

  const name = String(data.get('name') ?? '').trim();
  const email = String(data.get('email') ?? '').trim().toLowerCase();
  const rawPhone = String(data.get('phone_number') ?? '').trim();
  if (!name || name.length > 100) return { error: 'Enter a name of up to 100 characters.' };
  if (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return { error: 'Enter a valid email address.' };
  }
  const phone = normalizePhoneNumber(rawPhone, String(data.get('phone_country') ?? ''));
  if (!phone) return { error: 'Enter a valid phone number for the selected country code.' };

  const { error } = await account.client.from('teachers').insert({
    email,
    pending_display_name: name,
    pending_phone_number: phone,
  });
  if (error?.code === '23505') return { error: 'A teacher with that email is already in the list.' };
  if (error) return { error: 'Couldn’t save the teacher. Try again.' };

  revalidatePath(teachersPath);
  redirect(teachersPath + '?notice=added');
}

export async function createTeacherInviteLink(id: string): Promise<{ url: string } | { error: string }> {
  const account = await getDashboardAccount();
  if (account.kind !== 'account' || !account.canManageTeachers) {
    return { error: 'Only an administrator can create teacher invitations.' };
  }
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    return { error: 'Couldn’t find this teacher.' };
  }

  const admin = createTeacherInviteClient();
  if (!admin) return { error: 'Set SUPABASE_SECRET_KEY on the server to create invitation links.' };
  const { client, inviteUrl } = admin;
  const { data: teacher, error: readError } = await client.from('teachers')
    .select('email, invite_started_at, invited_at, invited_auth_user_id')
    .eq('id', id)
    .is('profile_id', null)
    .is('invite_accepted_at', null)
    .maybeSingle();
  if (readError) return { error: 'Couldn’t load the teacher invitation. Try again.' };
  if (!teacher) return { error: 'This teacher is no longer waiting for an invitation.' };

  // A concurrent request can rotate the token, so only one generation may run per teacher.
  const now = Date.now();
  const previousStart = teacher.invite_started_at;
  const previousStartMs = previousStart ? Date.parse(previousStart) : 0;
  const lastCreatedMs = teacher.invited_at ? Date.parse(teacher.invited_at) : 0;
  const busy = { error: 'An invitation link is already being created. Try again shortly.' };
  if (previousStartMs > lastCreatedMs && previousStartMs > now - 120_000) return busy;

  const startedAt = new Date(now).toISOString();
  const claim = client.from('teachers')
    .update({ invite_started_at: startedAt })
    .eq('id', id)
    .is('profile_id', null)
    .is('invite_accepted_at', null);
  const { data: claimed, error: claimError } = await (
    previousStart ? claim.eq('invite_started_at', previousStart) : claim.is('invite_started_at', null)
  ).select('id').maybeSingle();
  if (claimError) return { error: 'Couldn’t prepare the invitation. Try again.' };
  if (!claimed) return busy;

  const { data: invite, error } = await client.auth.admin.generateLink({
    type: 'invite',
    email: teacher.email,
    options: { redirectTo: inviteUrl },
  });

  const token = invite?.properties?.hashed_token;
  const authId = invite?.user?.id;
  if (error || !authId || !isTeacherInviteToken(token)) {
    if (error?.status && error.status >= 400 && error.status < 500) {
      await client.from('teachers').update({ invite_started_at: previousStart })
        .eq('id', id).eq('invite_started_at', startedAt).is('invite_accepted_at', null);
    }
    if (error?.code === 'email_exists' || error?.code === 'user_already_exists') {
      return { error: 'This email already has a Code Labs login. Review the existing account before inviting it as a teacher.' };
    }
    return { error: 'Couldn’t create an invitation link. Try again shortly.' };
  }
  if (teacher.invited_auth_user_id && teacher.invited_auth_user_id !== authId) {
    return { error: 'This invitation is linked to a different account. Review the teacher record before trying again.' };
  }

  const { data: saved, error: saveError } = await client.from('teachers')
    .update({ invited_auth_user_id: authId, invited_at: new Date().toISOString() })
    .eq('id', id)
    .eq('invite_started_at', startedAt)
    .is('invite_accepted_at', null)
    .select('id')
    .maybeSingle();
  if (saveError || !saved) return { error: 'Couldn’t save this invitation. Refresh the table and try again.' };

  const url = new URL(inviteUrl);
  url.searchParams.set('token_hash', token);
  revalidatePath(teachersPath);
  return { url: url.href };
}
