import { AuthEmailForm } from '@/components/auth/auth-email-form';
import { safeReturn } from '@/lib/auth-return';

export const instant = false;
export const metadata = { title: 'Resend confirmation email | Code Labs', robots: { index: false } };

export default async function ResendConfirmation({ searchParams }: { searchParams: Promise<{ next?: string; message?: string }> }) {
  const { next, message } = await searchParams;
  return <AuthEmailForm kind="confirmation" next={safeReturn(next)} message={message} />;
}
