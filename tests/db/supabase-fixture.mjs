import { readdir, readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const migrations = new URL('../../supabase/migrations/', import.meta.url);

export const fixtureId = number => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`;

export async function makeTestDatabase() {
  const db = new PGlite();
  // Supabase Auth's tables and JWT helpers are modeled locally. The
  // application tables, triggers, roles and policies run on real PostgreSQL.
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    grant usage on schema auth to authenticated, service_role;
    alter default privileges in schema public grant all on tables to service_role;

    create table auth.users (id uuid primary key, email_confirmed_at timestamptz);
    create table auth.sessions (
      id uuid primary key, user_id uuid references auth.users(id),
      created_at timestamptz, not_after timestamptz
    );
    create table auth.mfa_factors (user_id uuid references auth.users(id), status text);

    create function auth.jwt() returns jsonb language sql stable as $$
      select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
    $$;
    create function auth.uid() returns uuid language sql stable as $$
      select (auth.jwt() ->> 'sub')::uuid;
    $$;
  `);
  return db;
}

export async function applyMigrations(db, from, through) {
  const files = (await readdir(migrations)).filter(name => name.endsWith('.sql')).sort();
  for (const name of files.filter(name => name >= from && name <= through)) {
    const migration = await readFile(new URL(name, migrations), 'utf8');
    await db.transaction(tx => tx.exec(migration));
  }
}

export async function asAccount(db, accountId, callback, { aal = 'aal1', sessionId } = {}) {
  await db.query("select set_config('request.jwt.claims', $1, false)", [
    JSON.stringify({ sub: accountId, aal, session_id: sessionId }),
  ]);
  await db.exec('set role authenticated');
  try {
    return await callback();
  } finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claims', '{}', false)");
  }
}
