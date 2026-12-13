import 'server-only';

import { io } from 'next/cache';
import { createClient } from './server';

export async function getDashboardAccount() {
  // Supabase checks session expiry against the current time.
  await io();
  const client = await createClient();
  const { data, error } = await client.auth.getClaims();
  if (error || !data?.claims.sub) return { kind: 'guest' } as const;

  const [{ data: profile, error: profileError }, { data: canManageTeachers, error: permissionError }] = await Promise.all([
    client.from('profiles').select('display_name, role, phone_number').eq('id', data.claims.sub).maybeSingle(),
    client.rpc('can_manage_first_party_teachers'),
  ]);

  if (profileError) return { kind: 'error' } as const;
  if (!profile) return { kind: 'incomplete' } as const;
  if (permissionError) return { kind: 'error' } as const;
  return { kind: 'account', client, profile, claims: data.claims, canManageTeachers: canManageTeachers === true } as const;
}
