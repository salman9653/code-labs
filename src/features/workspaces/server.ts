import 'server-only';
import { cache } from 'react';
import { io } from 'next/cache';
import { redirect } from 'next/navigation';
import { authPath, mfaPath } from '@/lib/auth-return';
import { readWorkspaceAccess } from '@/features/auth/access';
import { requiresMfa } from '@/features/auth/mfa-policy';
import { hasRecoverySession } from '@/features/auth/recovery-session';
import { createClient } from '@/lib/supabase/server';
import { dashboardDestination, dashboardPaths, type ProviderLink } from './navigation';

export const getIdentity = cache(async () => {
  await io();
  const client = await createClient();
  const { data, error } = await client.auth.getClaims();
  if (error || !data?.claims.sub || data.claims.is_anonymous) return null;
  return { client, claims: data.claims, id: data.claims.sub, requestTime: Date.now() };
});

export async function requireIdentity(next = '/dashboard') {
  const identity = await getIdentity();
  if (!identity) redirect(authPath('/login', next));
  return identity;
}

export async function readData<T>(request: PromiseLike<{ data: unknown; error: unknown }>, fallback: T): Promise<T> {
  const { data, error } = await request;
  if (error) throw new Error('Could not load workspace data.');
  return data == null ? fallback : data as T;
}

export const getWorkspace = cache(async () => {
  const identity = await requireIdentity();
  const { client, id } = identity;
  if (await hasRecoverySession(identity.claims.session_id)) redirect('/reset-password');
  const access = await readWorkspaceAccess(client);
  if (requiresMfa(access)) redirect(mfaPath());
  const [profile, memberships] = await Promise.all([
    readData<{ display_name: string; role: string; phone_number?: string } | null>(
      client.from('profiles').select('display_name,role,phone_number').eq('id', id).maybeSingle(), null),
    readData<Membership[]>(client.from('organization_memberships').select(
      'role,organization:organizations(id,slug,name,kind,status,timezone,logo_url,description)',
    ).eq('profile_id', id).is('revoked_at', null), []),
  ]);
  return { ...identity, profile, memberships, access };
});

export async function requireFamilyWorkspace() {
  const work = await getWorkspace();
  const destination = dashboardDestination(work);
  if (destination !== dashboardPaths.family) redirect(destination ?? '/dashboard');
  return work;
}

type FamilyData = { enrollments: Enrollment[]; schools: (ProviderLink & { linked: boolean })[] };

export const getFamilyDashboard = cache((client: Awaited<ReturnType<typeof createClient>>) => {
  return readData<FamilyData>(client.rpc('family_dashboard'), { enrollments: [], schools: [] });
});

export type Organization = {
  id: string; slug: string; name: string; kind: string; status: string;
  timezone: string; logo_url?: string | null; description?: string | null;
};
export type Membership = { role: 'school_admin' | 'teacher'; organization: Organization };
export type Course = {
  id: string; organization_id: string; title: string; summary: string; level: string;
  price_minor: number; status: string; audience: 'public' | 'school';
};
export type Batch = {
  id: string; course_id: string; organization_id: string; label: string;
  audience: 'public' | 'school'; status: string; capacity: number; curriculum_snapshot?: string | null;
};
export type Session = {
  id: string; batch_id?: string; title: string; starts_at: string; ends_at?: string;
  status: string; change_note?: string | null; changed_at?: string | null; meeting_url?: string | null;
};
export type Learner = { id: string; display_name?: string; profile_id?: string; class: string };
export type Listing = {
  id: string; label: string; school: string; course: string;
  summary: string; price_minor: number; level?: string; audience?: string;
  available: number; first_class?: string; simulated?: boolean; time_zone?: string;
};
export type Enrollment = {
  id: string; learner_id: string; batch_id: string; organization_id: string; course: string;
  school: string; label: string; status: string; sessions: Session[]; feedback: string[]; curriculum?: string;
};
export type Billing = {
  simulated: boolean; rate_bps: number; override: boolean;
  plan: { id: string; price_minor: number } | null;
  terms: { id: string; starts_at: string; ends_at: string }[];
};
export type SupportCase = { id: string; message: string; answer?: string; status: string };

export function appLink(path: string) {
  return new URL(path, process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').href;
}
