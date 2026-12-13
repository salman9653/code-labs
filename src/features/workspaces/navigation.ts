import type { Membership } from './server';

export const dashboardPaths = {
  platform: '/dashboard/platform',
  teaching: '/dashboard/teaching',
  teachers: '/dashboard/teachers',
  family: '/dashboard/family',
  explore: '/dashboard/family/explore',
} as const;

export type ProviderLink = { id: string; name: string };
export type DashboardScope = { role: 'platform' | 'school' | 'teaching' } | { role: 'family'; schools: ProviderLink[] };
type IconName = 'overview' | 'platform' | 'school' | 'teaching' | 'explore' | 'teachers';
export type DashboardLink = { href: string; label: string; icon: IconName };

function adminSchools(memberships: Membership[]) {
  return memberships.filter(membership => membership.role === 'school_admin')
    .map(membership => membership.organization)
    .sort((a, b) => a.name.localeCompare(b.name) || a.slug.localeCompare(b.slug));
}

export function dashboardDestination({ profile, memberships, access }: {
  profile: { role: string } | null;
  memberships: Membership[];
  access: { platform_assigned: boolean };
}) {
  if (!profile) return '/signup';
  if (access.platform_assigned) return dashboardPaths.platform;
  const [school] = adminSchools(memberships);
  if (school) return '/dashboard/schools/' + school.slug;
  if (memberships.some(membership => membership.role === 'teacher')) return dashboardPaths.teaching;
  if (profile.role === 'parent' || profile.role === 'student') return dashboardPaths.family;
  return null;
}

export function dashboardLinks(scope: DashboardScope, memberships: Membership[], canManageTeachers: boolean): DashboardLink[] {
  switch (scope.role) {
    case 'platform':
      return [{ href: dashboardPaths.platform, label: 'Platform admin', icon: 'platform' }];
    case 'teaching':
      return [{ href: dashboardPaths.teaching, label: 'My teaching', icon: 'teaching' }];
    case 'school': {
      const links: DashboardLink[] = adminSchools(memberships).map(school =>
        ({ href: '/dashboard/schools/' + school.slug, label: school.name, icon: 'school' }));
      if (canManageTeachers) links.push({ href: dashboardPaths.teachers, label: 'Teachers', icon: 'teachers' });
      return links;
    }
    case 'family':
      return [
        { href: dashboardPaths.family, label: 'Home', icon: 'overview' },
        { href: dashboardPaths.explore, label: 'Explore classes', icon: 'explore' },
        ...scope.schools.map((school): DashboardLink =>
          ({ href: dashboardPaths.family + '/' + school.id, label: school.name, icon: 'school' })),
      ];
  }
}
