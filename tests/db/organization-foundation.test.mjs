import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { applyMigrations, asAccount, fixtureId, makeTestDatabase } from './supabase-fixture.mjs';

const foundation = '20261209182731_create_organization_foundation.sql';
const retirement = '20261213190000_retire_legacy_teacher_invitations.sql';
const legacyAdmin = fixtureId(1);
const greenfieldAdmin = fixtureId(2);
const oakAdmin = fixtureId(3);
const parent = fixtureId(4);
const otherParent = fixtureId(5);
const platformAdmin = fixtureId(6);
const legacyTeacher = fixtureId(7);
const newStudent = fixtureId(8);
const newTeacher = fixtureId(9);
const greenfield = fixtureId(11);
const oak = fixtureId(12);
const learner = fixtureId(13);
const platformSession = fixtureId(21);
const oldTeacherSession = fixtureId(22);
const activeTeacherSession = fixtureId(23);
const newTeacherSession = fixtureId(24);

let db;
const rows = async (sql, params) => (await db.query(sql, params)).rows;

before(async () => {
  db = await makeTestDatabase();
  await applyMigrations(db, '', '20261207115236_create_teacher_directory_and_invitations.sql');

  const existing = [
    [legacyAdmin, 'admin'], [greenfieldAdmin, 'parent'], [oakAdmin, 'parent'],
    [parent, 'parent'], [otherParent, 'parent'], [platformAdmin, 'parent'], [legacyTeacher, 'teacher'],
  ];
  await db.query('insert into auth.users select unnest($1::uuid[]), now()', [
    [...existing.map(([id]) => id), newStudent],
  ]);
  for (const [id, role] of existing) {
    await db.query(`insert into public.profiles (id, display_name, role, phone_number)
      values ($1, 'Synthetic profile', $2, '+919876543210')`, [id, role]);
  }
  await db.query(`insert into auth.sessions (id, user_id, created_at)
    values ($1, $2, now()), ($3, $4, now() - interval '1 day'), ($5, $4, now())`,
  [platformSession, platformAdmin, oldTeacherSession, legacyTeacher, activeTeacherSession]);
  await db.query(`insert into public.teachers
    (profile_id, email, invited_at, invite_accepted_at, invited_auth_user_id, activation_session_id, activated_at)
    values ($1, 'teacher@example.test', now(), now(), $1, $2, now())`, [legacyTeacher, activeTeacherSession]);
  await db.query(`insert into public.students (id, class, display_name, parent_profile_id)
    values ($1, 'Class 3', 'Synthetic learner', $2)`, [learner, parent]);

  await applyMigrations(db, foundation, retirement);

  await db.query(`insert into public.organizations (id, slug, name, kind, status)
    values ($1, 'greenfield', 'Greenfield', 'school', 'active'), ($2, 'oak-school', 'Oak', 'school', 'draft')`,
  [greenfield, oak]);
  await db.query(`insert into public.organization_memberships (organization_id, profile_id, role)
    values ($1, $2, 'school_admin'), ($3, $4, 'school_admin')`, [greenfield, greenfieldAdmin, oak, oakAdmin]);
});

after(async () => db?.close());

test('school staff can read their tenant and cannot read another tenant or grant themselves roles', async () => {
  await asAccount(db, greenfieldAdmin, async () => {
    assert.deepEqual(await rows('select slug from public.organizations'), [{ slug: 'greenfield' }]);
    assert.deepEqual(await rows('select organization_id from public.organization_memberships'), [
      { organization_id: greenfield },
    ]);
    await assert.rejects(db.query(`insert into public.organization_memberships (organization_id, profile_id, role)
      values ($1, $2, 'school_admin')`, [oak, greenfieldAdmin]), { code: '42501' });
    assert.deepEqual(await rows('select can_manage_first_party_teachers() as allowed'), [{ allowed: false }]);
    assert.deepEqual(await rows('select id from public.teachers'), []);
    assert.deepEqual(await rows('select display_name from public.profiles where id = $1', [legacyTeacher]), []);
  });
  await asAccount(db, oakAdmin, async () => {
    assert.deepEqual(await rows('select slug, status from public.organizations'), [
      { slug: 'oak-school', status: 'draft' },
    ]);
  });
});

test('legacy admin grants are restricted to Code Labs and take effect immediately when revoked', async () => {
  await asAccount(db, legacyAdmin, async () => {
    assert.deepEqual(await rows('select slug from public.organizations'), [{ slug: 'code-labs' }]);
    assert.deepEqual(await rows('select can_manage_first_party_teachers() as allowed'), [{ allowed: true }]);
    assert.deepEqual(await rows('select email from public.teachers'), [{ email: 'teacher@example.test' }]);
    await assert.rejects(db.query(`insert into public.teachers (email, pending_display_name, pending_phone_number)
      values ('old-invite@example.test', 'Synthetic teacher', '+919876543210')`), { code: '42501' });
    assert.deepEqual(await rows('select profile_id from public.platform_admins'), []);
  });

  await db.query('update public.organization_memberships set revoked_at = now() where profile_id = $1', [legacyAdmin]);
  await asAccount(db, legacyAdmin, async () => {
    assert.deepEqual(await rows('select can_manage_first_party_teachers() as allowed'), [{ allowed: false }]);
    assert.deepEqual(await rows('select id from public.teachers'), []);
  });
});

test('legacy teacher activation still rejects sessions issued before activation', async () => {
  await asAccount(db, legacyTeacher, async () => {
    assert.deepEqual(await rows('select slug from public.organizations'), []);
    assert.deepEqual(await rows('select id from public.organization_memberships'), []);
  }, { sessionId: oldTeacherSession });

  await asAccount(db, legacyTeacher, async () => {
    assert.deepEqual(await rows('select slug from public.organizations'), [{ slug: 'code-labs' }]);
    assert.deepEqual(await rows('select role from public.organization_memberships'), [{ role: 'teacher' }]);
    assert.deepEqual(await rows('select can_manage_first_party_teachers() as allowed'), [{ allowed: false }]);
  }, { sessionId: activeTeacherSession });
});

test('a pending legacy invitation cannot activate a teacher after retirement', async () => {
  await db.query('insert into auth.users values ($1, now())', [newTeacher]);
  await db.query('insert into auth.sessions (id, user_id, created_at) values ($1, $2, now())',
    [newTeacherSession, newTeacher]);
  await db.query(`insert into public.teachers
    (email, pending_display_name, pending_phone_number, invited_at, invited_auth_user_id,
      invite_accepted_at, activation_session_id)
    values ('pending@example.test', 'Synthetic teacher', '+919876543210', now(), $1, now(), $2)`,
  [newTeacher, newTeacherSession]);
  await db.exec('set role service_role');
  try {
    await assert.rejects(db.query('select public.record_teacher_invite_acceptance($1, $2, $3)',
      ['pending@example.test', newTeacher, newTeacherSession]), { code: '42501' });
    await assert.rejects(db.query('select public.activate_teacher($1, $2)', [newTeacher, newTeacherSession]), { code: '42501' });
  } finally {
    await db.exec('reset role');
  }
  await asAccount(db, newTeacher, async () => {
    assert.deepEqual(await rows('select slug from public.organizations'), []);
    assert.deepEqual(await rows('select role from public.organization_memberships'), []);
  }, { sessionId: newTeacherSession });
});

test('guardian access stays scoped and direct student signup requires an invitation', async () => {
  await asAccount(db, otherParent, async () => {
    assert.deepEqual(await rows('select id from public.students'), []);
    assert.deepEqual(await rows('select learner_id from public.learner_guardians'), []);
  });
  await asAccount(db, parent, async () => {
    assert.deepEqual(await rows('select id from public.students'), [{ id: learner }]);
    await db.query(`insert into public.students (class, display_name, parent_profile_id)
      values ('Class 2', 'Second learner', $1)`, [parent]);
    assert.equal((await rows('select learner_id from public.learner_guardians')).length, 2);
  });
  await db.query('update public.learner_guardians set revoked_at = now() where learner_id = $1', [learner]);
  await asAccount(db, parent, async () => {
    assert.deepEqual(await rows('select id from public.students where id = $1', [learner]), []);
  });
  await asAccount(db, newStudent, async () => {
    await assert.rejects(db.query("select public.complete_signup_profile('student', 'New learner', null, 'Class 6')"),
      { code: '42501' });
    assert.deepEqual(await rows('select class from public.students'), []);
  });
});

test('platform bootstrap is operator-only, audited and requires a live MFA session', async () => {
  await assert.rejects(db.query("select private.bootstrap_platform_admin($1, 'Test setup')", [platformAdmin]), {
    code: '23514',
  });
  await db.query("insert into auth.mfa_factors values ($1, 'verified')", [platformAdmin]);
  await db.query("select private.bootstrap_platform_admin($1, 'Test setup')", [platformAdmin]);
  assert.deepEqual(await rows('select action from private.audit_events'), [{ action: 'platform_admin.bootstrapped' }]);
  await assert.rejects(db.query("select private.bootstrap_platform_admin($1, 'Repeated setup')", [platformAdmin]), {
    code: '23514',
  });
  assert.deepEqual(await rows(`select has_function_privilege('authenticated',
    'private.bootstrap_platform_admin(uuid, text)', 'EXECUTE') as allowed`), [{ allowed: false }]);
  await asAccount(db, platformAdmin, async () => {
    assert.deepEqual(await rows('select profile_id from public.platform_admins'), []);
  }, { sessionId: platformSession });
  await asAccount(db, platformAdmin, async () => {
    assert.deepEqual(await rows('select profile_id from public.platform_admins'), [{ profile_id: platformAdmin }]);
    assert.deepEqual(await rows('select id from public.organizations'), []);
  }, { aal: 'aal2', sessionId: platformSession });
  await db.query("update auth.sessions set not_after = now() - interval '1 second' where id = $1", [platformSession]);
  await asAccount(db, platformAdmin, async () => {
    assert.deepEqual(await rows('select profile_id from public.platform_admins'), []);
  }, { aal: 'aal2', sessionId: platformSession });
});
