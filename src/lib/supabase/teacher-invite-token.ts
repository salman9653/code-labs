export function isTeacherInviteToken(token: unknown): token is string {
  // Supabase Auth encodes the SHA-224 invite hash as 56 hexadecimal characters.
  return typeof token === 'string' && /^[0-9a-f]{56}$/.test(token);
}
