import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import { mfaPath, safeReturn } from '@/lib/auth-return';
import { requiresMfa, type WorkspaceAccess } from './mfa-policy';

export async function readWorkspaceAccess(client: SupabaseClient): Promise<WorkspaceAccess> {
  const { data, error } = await client.rpc('workspace_account');
  if (error || typeof data?.platform_assigned !== 'boolean' || typeof data.platform_access !== 'boolean') {
    throw new Error('Could not check workspace access.');
  }
  return data;
}

export async function postSignInDestination(client: SupabaseClient, next?: string) {
  const destination = safeReturn(next) ?? '/dashboard';
  return requiresMfa(await readWorkspaceAccess(client)) ? mfaPath(destination) : destination;
}
