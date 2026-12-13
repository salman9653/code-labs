import type { Metadata } from 'next';
import { io } from 'next/cache';
import { AuthPage } from '@/components/auth/auth-page';
import { getSignupPartner } from '@/features/auth/signup-partner';
import { safeReturn } from '@/lib/auth-return';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Log in | Code Labs' };
export const instant = false;

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ message?: string; next?: string }> }) {
  await io();
  const { message, next } = await searchParams;
  const destination = safeReturn(next);
  const partner = destination?.startsWith('/join/') ? await getSignupPartner(await createClient(), destination) : undefined;
  return <AuthPage mode="login" message={message} next={destination} partner={partner} />;
}
