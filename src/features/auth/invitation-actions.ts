import 'server-only';

import { acceptWorkspaceLink, sendWorkspaceCode, verifyWorkspaceCode } from '@/features/workspaces/mutations';
import { safeReturn } from '@/lib/auth-return';

function invitationContext(form: FormData) {
  const kind = form.get('kind');
  const target = form.get('target');
  const path = safeReturn(form.get('path'));
  if (typeof target !== 'string' || !/^[0-9a-f-]{36}$/i.test(target) || !path) return null;
  if (kind === 'school' && /^\/join\/[a-z0-9-]+$/i.test(path)) return { kind, target, path };
  if (kind === 'invite' && path.toLowerCase() === '/invite/' + target.toLowerCase()) return { kind, target, path };
  return null;
}

export async function sendInvitationCode(form: FormData) {
  const context = invitationContext(form);
  return context ? sendWorkspaceCode(context.kind, context.target, context.path, form) : '/dashboard';
}

export async function verifyInvitationCode(form: FormData) {
  const context = invitationContext(form);
  return context ? verifyWorkspaceCode(context.kind, context.target, context.path, form) : '/dashboard';
}

export async function connectSchoolLearner(form: FormData) {
  const context = invitationContext(form);
  return context?.kind === 'school'
    ? acceptWorkspaceLink(context.kind, context.target, context.path, form)
    : '/dashboard';
}
