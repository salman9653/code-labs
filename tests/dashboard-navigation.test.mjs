import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dashboardDestination, dashboardLinks, dashboardPaths } from '../src/features/workspaces/navigation.ts';

const familyProfile = { role: 'parent' };
const school = { id: 'school-1', slug: 'oak', name: 'Oak School', kind: 'school' };
const schoolAdmin = { role: 'school_admin', organization: school };
const teacher = { role: 'teacher', organization: school };

test('dashboard entry uses assigned workspace roles before the base profile', () => {
  const entry = (profile, memberships, platform_assigned = false) =>
    dashboardDestination({ profile, memberships, access: { platform_assigned } });

  assert.equal(entry(familyProfile, [schoolAdmin, teacher], true), dashboardPaths.platform);
  assert.equal(entry(familyProfile, [teacher, schoolAdmin]), '/dashboard/schools/oak');
  assert.equal(entry(familyProfile, [teacher]), dashboardPaths.teaching);
  assert.equal(entry(familyProfile, []), dashboardPaths.family);
  assert.equal(entry({ role: 'student' }, []), dashboardPaths.family);
  assert.equal(entry({ role: 'teacher' }, []), null);
  assert.equal(entry(null, []), '/signup');
});

test('dashboard links are scoped to their workspace and have icons', () => {
  const links = scope => dashboardLinks(scope, [schoolAdmin, teacher], false);
  assert.deepEqual(links({ role: 'platform' }), [
    { href: dashboardPaths.platform, label: 'Platform admin', icon: 'platform' },
  ]);
  assert.deepEqual(links({ role: 'teaching' }).map(link => link.href), [dashboardPaths.teaching]);
  assert.deepEqual(links({ role: 'school' }).map(link => link.href), ['/dashboard/schools/oak']);
  assert.deepEqual(dashboardLinks({ role: 'school' }, [
    { role: 'school_admin', organization: { id: 'code-labs', slug: 'code-labs', name: 'Code Labs', kind: 'first_party' } },
  ], true).map(link => link.href), ['/dashboard/schools/code-labs', dashboardPaths.teachers]);
  assert.deepEqual(links({ role: 'family', schools: [school] }).map(link => [link.href, link.icon]), [
    [dashboardPaths.family, 'overview'],
    [dashboardPaths.explore, 'explore'],
    [dashboardPaths.family + '/school-1', 'school'],
  ]);
});
