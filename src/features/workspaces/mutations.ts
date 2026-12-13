import 'server-only';

import { createHmac, randomInt } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { authPath, safeReturn } from '@/lib/auth-return';
import { createPrivilegedClient } from '@/lib/supabase/admin';
import { getIdentity } from './server';
import { parseRosterCsv } from './roster';

const operations = {
  school: ['create', 'branding', 'submit_review', 'review', 'school_status', 'roster_import', 'disable_roster',
    'invite_staff', 'revoke_staff', 'revoke_invite', 'invite_student', 'add_learner'],
  class: ['template', 'archive_template', 'course', 'course_update', 'batch', 'assign', 'unassign', 'batch_status',
    'session', 'session_update', 'attendance', 'feedback', 'support_open', 'support_resolve', 'withdraw'],
  billing: ['plan', 'rate', 'subscribe', 'book'],
};

function report(path: string, notice: string, isError = false) {
  revalidatePath('/dashboard');
  return `${safeReturn(path) || '/dashboard'}?${isError ? 'error' : 'notice'}=${encodeURIComponent(notice)}`;
}

function fields(form: FormData) {
  return Object.fromEntries(Array.from(form.entries()).filter(([key, value]) => !key.startsWith('$ACTION_') && typeof value === 'string')
    .map(([key, value]) => [key, String(value).trim()]));
}

function minorUnits(amount: string, maximum: number) {
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(amount)) throw new Error('Use a non-negative amount with up to two decimals.');
  const [whole, fraction = ''] = amount.split('.');
  const value = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (value > maximum) throw new Error('The amount is too large.');
  return String(value);
}

export async function workspaceCommand(
  domain: keyof typeof operations, op: string, destination: string, form: FormData,
) {
  const path = safeReturn(destination) ?? '/dashboard';
  const identity = await getIdentity();
  if (!identity) return authPath('/login', path);
  const { client } = identity;
  if (!Object.hasOwn(operations, domain) || !operations[domain].includes(op)) return report(path, 'Invalid action.', true);
  const data: Record<string, unknown> = fields(form);
  try {
    if ('price' in data && data.price !== '') data.price_minor = minorUnits(String(data.price), 100_000_000);
    if ('percentage' in data && data.percentage !== '') data.rate_bps = minorUnits(String(data.percentage), 10_000);
    if (op === 'roster_import') {
      data.items = data.csv ? parseRosterCsv(String(data.csv)) : [{
        ref: data.ref, name: data.name, grade: data.grade, email: data.email,
      }];
      delete data.csv;
    }
    if (Object.values(data).some(value => typeof value === 'string' && value.length > 3500)) throw new Error('One of the fields is too long.');
  } catch (error) {
    return report(path, error instanceof Error ? error.message : 'Check the form.', true);
  }
  const result = await client.rpc(`${domain}_command`, { op, data });
  if (result.error) {
    return report(path, result.error.code === 'P0001' ? result.error.message : 'Could not save. Check the details and your access.', true);
  }
  if (op === 'create') return `/dashboard/schools/${encodeURIComponent(String(data.slug).toLowerCase())}`;
  if (op === 'book') return report('/dashboard', Number(data.expected_minor) > 0 ? 'Test purchase confirmed. Your class seat is booked.' : 'Your class seat is booked.');
  if (op === 'subscribe') return report(path, 'Test subscription confirmed. No money was collected.');
  return report(path, 'Saved.');
}

function mailInput(intent: string, target: string, form: FormData) {
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  if (!['school', 'invite'].includes(intent) || !/^[0-9a-f-]{36}$/i.test(target) ||
    email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return null;
  return email;
}

async function mailboxOperation(op: 'issue' | 'verify', intent: string, target: string, path: string, form: FormData) {
  const identity = await getIdentity();
  if (!identity) return authPath('/login', path);
  const email = mailInput(intent, target, form);
  const secret = process.env.CODE_LABS_MAILBOX_SECRET;
  const key = process.env.SUPABASE_SECRET_KEY;
  const sender = process.env.CODE_LABS_EMAIL_FROM;
  const resend = process.env.RESEND_API_KEY;
  const session = identity.claims.session_id;
  if (!email || typeof session !== 'string') return report(path, 'Enter a valid email address.', true);
  if (!secret || secret.length < 32 || !key || !sender || !resend) return report(path, 'School verification email is not configured.', true);
  const code = op === 'issue' ? randomInt(100_000, 1_000_000).toString() : String(form.get('code') ?? '').trim();
  if (!/^\d{6}$/.test(code)) return report(path, 'Enter the six-digit email code.', true);
  const proof = createHmac('sha256', secret).update(`${session}:${intent}:${target}:${email}:${code}`).digest('hex');
  const admin = createPrivilegedClient(key);
  const { data, error } = await admin.rpc('mailbox_command', {
    op, account: identity.id, sid: session, intent, target, address: email, proof,
  });
  if (error) return report(path, 'Could not verify the request. Try again shortly.', true);
  if (op === 'verify') {
    if (!data) return report(path, 'The email code is incorrect or expired.', true);
    return;
  }
  if (data) {
    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${resend}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ from: sender, to: [email], subject: 'Your Code Labs verification code',
        text: `Your Code Labs code is ${code}. It expires in 10 minutes. Only use it on the Code Labs page you opened.` }),
    }).catch(() => null);
    if (!sent?.ok) return report(path, 'Email delivery is temporarily unavailable.', true);
  }
  return report(path, 'If that email is eligible, a verification code has been sent.');
}

export async function sendWorkspaceCode(intent: string, target: string, destination: string, form: FormData) {
  return (await mailboxOperation('issue', intent, target, safeReturn(destination) ?? '/dashboard', form)) ?? '/dashboard';
}

export async function verifyWorkspaceCode(intent: string, target: string, destination: string, form: FormData) {
  const path = safeReturn(destination) ?? '/dashboard';
  const result = await mailboxOperation('verify', intent, target, path, form);
  if (result) return result;
  if (intent === 'invite') {
    return acceptWorkspaceLink(intent, target, path, form, '/dashboard');
  }
  return report(path, 'Email verified. Select the school learner to connect.');
}

export async function acceptWorkspaceLink(intent: string, target: string, destination: string, form: FormData, success = '/dashboard') {
  const path = safeReturn(destination) ?? '/dashboard';
  const identity = await getIdentity();
  if (!identity) return authPath('/login', path);
  const { client } = identity;
  const { data, error } = await client.rpc('accept_workspace_link', {
    intent, target, record_id: form.get('record_id') || null, existing_learner: form.get('existing_learner') || null,
    display_name: String(form.get('display_name') || '').trim(),
  });
  if (error) return report(path, error.code === 'P0001' ? error.message : 'Could not activate this link. Check the learner and retry.', true);
  if (!data) return report(path, 'Link could not be activated.', true);
  return report(success, intent === 'school' ? 'School linked.' : 'Invitation accepted.');
}
