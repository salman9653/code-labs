import { createClient } from '@/lib/supabase/server';
import { CatalogCards } from '@/features/workspaces/catalog';
import { PublicContent } from '@/features/workspaces/public-frame';
import type { Listing } from '@/features/workspaces/server';

export const instant = false;
export const metadata = { title: 'Explore courses | Code Labs' };

export default async function ExplorePage() {
  const client = await createClient();
  const { data, error } = await client.rpc('catalog_list');
  return <PublicContent title="Explore coding courses" description="Browse public courses from Code Labs and participating schools. Find a batch that works for your learner.">
    {error ? <p role="alert">We couldn’t load the class catalog. Try refreshing in a moment.</p> : <CatalogCards listings={(data ?? []) as Listing[]} />}
  </PublicContent>;
}
