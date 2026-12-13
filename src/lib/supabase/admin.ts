import 'server-only';
import { createClient } from '@supabase/supabase-js';

export function teacherInviteConfig() {
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!key || !appUrl) return null;

  const origin = new URL(appUrl).origin;
  return { key, inviteUrl: new URL('/auth/teacher-invite', origin).href };
}

export function createTeacherInviteClient() {
  const config = teacherInviteConfig();
  if (!config) return null;

  return { client: createPrivilegedClient(config.key), inviteUrl: config.inviteUrl };
}

export function createPrivilegedClient(key: string) {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
