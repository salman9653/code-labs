import 'server-only';
import { createClient } from '@supabase/supabase-js';

export function createPrivilegedClient(key: string) {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
