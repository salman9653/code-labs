import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

export async function getSignupPartner(client: SupabaseClient, next?: string) {
  if (!next?.startsWith('/join/')) return undefined;
  const { data } = await client.rpc('school_brand', { school_slug: next.split('/')[2] });
  return (data as { name: string; logo_url?: string } | null) ?? undefined;
}
