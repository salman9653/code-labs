export const returnCookie = 'code-labs-return';

const permitted = /^\/(?:dashboard(?:\/[a-z0-9-]+)*|signup\/school|join\/[a-z0-9-]+|invite\/[0-9a-f-]+|checkout\/[0-9a-f-]+|explore|account\/security)$/i;

export function safeReturn(value: unknown) {
  return typeof value === 'string' && value.length <= 180 && permitted.test(value) ? value : undefined;
}

export function authPath(path: '/login' | '/signup' | '/signup/school' | '/forgot-password' | '/reset-password' | '/resend-confirmation', next?: string, message?: string) {
  const query = new URLSearchParams();
  if (safeReturn(next)) query.set('next', next!);
  if (message) query.set('message', message);
  return query.size ? path + '?' + query.toString() : path;
}

export function mfaPath(next?: string, error?: string, screen: '/mfa' | '/account/security' = '/mfa') {
  const query = new URLSearchParams();
  const destination = safeReturn(next);
  if (destination && destination !== '/dashboard') query.set('next', destination);
  if (error) query.set('error', error);
  return query.size ? screen + '?' + query.toString() : screen;
}
