import type { Metadata } from 'next';
import { AuthPage } from '@/components/auth/auth-page';
import { safeReturn } from '@/lib/auth-return';

export const metadata: Metadata = { title: 'Log in | Code Labs' };
export const instant = false;

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ message?: string; next?: string }> }) {
  const { message, next } = await searchParams;
  return <AuthPage mode="login" message={message} next={safeReturn(next)} />;
}
