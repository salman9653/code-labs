import { FamilyHome } from '@/features/workspaces/family-home';
import type { Messages } from '@/features/workspaces/forms';

export const instant = false;

export default async function FamilySchool({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Messages> }) {
  const [{ id }, messages] = await Promise.all([params, searchParams]);
  return <FamilyHome focusSchool={id} messages={messages} />;
}
