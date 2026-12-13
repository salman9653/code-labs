import { CatalogCards } from '@/features/workspaces/catalog';
import { requireFamilyWorkspace, type Listing } from '@/features/workspaces/server';

export const metadata = { title: 'Explore classes | Code Labs' };
export const instant = false;

export default async function FamilyExplore() {
  const { client } = await requireFamilyWorkspace();
  const { data, error } = await client.rpc('catalog_list');

  return <div className="grid gap-5">
    <h1 className="font-heading text-4xl">Explore classes</h1>
    {error ? <p role="alert">We couldn’t load the class catalog. Try refreshing in a moment.</p>
      : <CatalogCards listings={(data ?? []) as Listing[]} />}
  </div>;
}
