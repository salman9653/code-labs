import { NextResponse } from 'next/server';
import { beginTotp } from '@/features/auth/mfa-actions';
import { postForm } from '@/lib/http/post-form';

export const POST = postForm(async (form) => {
  const state = await beginTotp(form);
  return NextResponse.json(state ?? { error: 'Log in again to continue setting up your authenticator.' }, {
    status: state ? 200 : 401,
    headers: { 'Cache-Control': 'no-store' },
  });
});
