import 'server-only';

import { cookies } from 'next/headers';
import { authFlowCookieOptions } from '@/lib/supabase/signup-flow';

export const recoverySessionCookie = 'code-labs-recovery-session';

export function matchesRecoverySession(marker: string | undefined, sessionId: unknown) {
  return typeof sessionId === 'string' && Boolean(sessionId) && marker === sessionId;
}

export async function hasRecoverySession(sessionId: unknown) {
  return matchesRecoverySession((await cookies()).get(recoverySessionCookie)?.value, sessionId);
}

export async function markRecoverySession(sessionId: unknown) {
  if (typeof sessionId !== 'string' || !sessionId) return false;
  (await cookies()).set(recoverySessionCookie, sessionId, { ...authFlowCookieOptions, maxAge: 15 * 60 });
  return true;
}
