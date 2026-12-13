import { FamilyHome } from '@/features/workspaces/family-home';
import type { Messages } from '@/features/workspaces/forms';

export const instant = false;

export default async function FamilyDashboard({ searchParams }: { searchParams: Promise<Messages> }) {
  return <FamilyHome messages={await searchParams} />;
}
