-- Staff permissions belong to an organization, independently of a profile's onboarding role.
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(slug) between 3 and 63 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  kind text not null check (kind in ('school', 'provider', 'first_party')),
  status text not null default 'draft' check (status in ('draft', 'active', 'suspended', 'archived')),
  timezone text not null default 'UTC',
  created_by_profile_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index organizations_first_party_key on public.organizations (kind) where kind = 'first_party';
create index organizations_creator_idx on public.organizations (created_by_profile_id);

create table public.organization_memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  profile_id uuid not null references public.profiles(id) on delete restrict,
  role text not null check (role in ('school_admin', 'teacher')),
  requires_legacy_teacher_session boolean not null default false,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (organization_id, profile_id, role),
  check (not requires_legacy_teacher_session or role = 'teacher'),
  check (revoked_at is null or revoked_at >= granted_at)
);

create index organization_memberships_profile_idx on public.organization_memberships (profile_id);

create table public.learner_guardians (
  learner_id uuid not null references public.students(id) on delete cascade,
  guardian_profile_id uuid not null references public.profiles(id) on delete restrict,
  linked_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (learner_id, guardian_profile_id),
  check (revoked_at is null or revoked_at >= linked_at)
);

create index learner_guardians_guardian_idx on public.learner_guardians (guardian_profile_id);

create table public.platform_admins (
  profile_id uuid primary key references public.profiles(id) on delete restrict,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  check (revoked_at is null or revoked_at >= granted_at)
);

create table private.audit_events (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  actor_database_role text not null,
  subject_profile_id uuid not null,
  reason text not null,
  created_at timestamptz not null default now()
);

alter table public.organizations enable row level security;
alter table public.organization_memberships enable row level security;
alter table public.learner_guardians enable row level security;
alter table public.platform_admins enable row level security;
alter table private.audit_events enable row level security;

revoke all on public.organizations, public.organization_memberships, public.learner_guardians,
  public.platform_admins, private.audit_events from public, anon, authenticated, service_role;
grant select (id, slug, name, kind, status, timezone, created_at) on public.organizations to authenticated;
grant select (id, organization_id, profile_id, role, granted_at, revoked_at)
  on public.organization_memberships to authenticated;
grant select on public.learner_guardians to authenticated;
grant select (profile_id) on public.platform_admins to authenticated;

insert into public.organizations (slug, name, kind, status)
values ('code-labs', 'Code Labs', 'first_party', 'active');

insert into public.organization_memberships (organization_id, profile_id, role)
select organization.id, profile.id, 'school_admin'
from public.organizations as organization
cross join public.profiles as profile
where organization.kind = 'first_party' and profile.role = 'admin';

insert into public.organization_memberships (organization_id, profile_id, role, requires_legacy_teacher_session, granted_at)
select organization.id, teacher.profile_id, 'teacher', true, teacher.activated_at
from public.organizations as organization
cross join public.teachers as teacher
where organization.kind = 'first_party' and teacher.profile_id is not null;

insert into public.learner_guardians (learner_id, guardian_profile_id, linked_at)
select id, parent_profile_id, created_at from public.students where parent_profile_id is not null;

-- Preserve the existing activation contract until organization-scoped invites replace it.
create function private.attach_legacy_teacher_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.organization_memberships (organization_id, profile_id, role, requires_legacy_teacher_session, granted_at)
  select id, new.profile_id, 'teacher', true, new.activated_at
  from public.organizations where kind = 'first_party'
  on conflict (organization_id, profile_id, role) do nothing;
  return null;
end;
$$;

revoke all on function private.attach_legacy_teacher_membership() from public, anon, authenticated, service_role;
create trigger teachers_attach_legacy_membership
  after update of profile_id on public.teachers
  for each row when (old.profile_id is null and new.profile_id is not null)
  execute function private.attach_legacy_teacher_membership();

-- The legacy insert field is an input adapter. Reads use the guardian relationship.
create function private.attach_legacy_guardian()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.learner_guardians (learner_id, guardian_profile_id, linked_at)
  values (new.id, new.parent_profile_id, new.created_at);
  return null;
end;
$$;

revoke all on function private.attach_legacy_guardian() from public, anon, authenticated, service_role;
create trigger students_attach_legacy_guardian
  after insert on public.students
  for each row when (new.parent_profile_id is not null)
  execute function private.attach_legacy_guardian();

create function private.has_organization_role(target_organization_id uuid, required_role text default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_memberships as membership
    where membership.organization_id = target_organization_id
      and membership.profile_id = (select auth.uid())
      and membership.revoked_at is null
      and (required_role is null or membership.role = required_role)
      and (not membership.requires_legacy_teacher_session or (select private.current_teacher_session_is_allowed()))
  );
$$;

revoke all on function private.has_organization_role(uuid, text) from public, anon, authenticated, service_role;
grant execute on function private.has_organization_role(uuid, text) to authenticated;

create policy organizations_read_for_staff on public.organizations for select to authenticated
  using ((select private.has_organization_role(id)));

create policy organization_memberships_read_own_or_managed on public.organization_memberships for select to authenticated
  using (
    (profile_id = (select auth.uid()) and revoked_at is null
      and (not requires_legacy_teacher_session or (select private.current_teacher_session_is_allowed())))
    or (select private.has_organization_role(organization_id, 'school_admin'))
  );

create policy learner_guardians_read_own on public.learner_guardians for select to authenticated
  using (guardian_profile_id = (select auth.uid()) and revoked_at is null);

alter policy students_read_own on public.students using (
  profile_id = (select auth.uid())
  or exists (
    select 1 from public.learner_guardians as guardian
    where guardian.learner_id = students.id and guardian.guardian_profile_id = (select auth.uid())
      and guardian.revoked_at is null
  )
);

create or replace function private.can_manage_teachers()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organizations as organization
    where organization.kind = 'first_party' and organization.status = 'active'
      and (select private.has_organization_role(organization.id, 'school_admin'))
  );
$$;

alter policy profiles_admin_read_teachers on public.profiles using (
  (select private.can_manage_teachers()) and exists (
    select 1 from public.teachers as teacher where teacher.profile_id = profiles.id
  )
);

-- The dashboard and the existing teacher policies use the same database decision.
create function public.can_manage_first_party_teachers()
returns boolean
language sql
stable
security invoker
set search_path = ''
return private.can_manage_teachers();

revoke all on function public.can_manage_first_party_teachers() from public, anon, authenticated, service_role;
grant execute on function public.can_manage_first_party_teachers() to authenticated;

create function private.has_active_mfa_session()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.jwt()) ->> 'aal' = 'aal2' and exists (
    select 1 from auth.sessions as session
    where session.id = nullif((select auth.jwt()) ->> 'session_id', '')::uuid
      and session.user_id = (select auth.uid())
      and (session.not_after is null or session.not_after > now())
  );
$$;

revoke all on function private.has_active_mfa_session() from public, anon, authenticated, service_role;
grant execute on function private.has_active_mfa_session() to authenticated;

create policy platform_admins_read_own_with_mfa on public.platform_admins for select to authenticated
  using (profile_id = (select auth.uid()) and revoked_at is null and (select private.has_active_mfa_session()));

-- A database operator must verify the intended account before calling this one-time function.
create function private.bootstrap_platform_admin(target_profile_id uuid, grant_reason text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if grant_reason is null or char_length(btrim(grant_reason)) not between 1 and 500 then
    raise exception 'A grant reason is required' using errcode = '22023';
  end if;

  lock table public.platform_admins in share row exclusive mode;
  if exists (select 1 from public.platform_admins) then
    raise exception 'Initial platform admin has already been provisioned' using errcode = '23514';
  end if;

  if not exists (
    select 1 from public.profiles as profile
    join auth.users as account on account.id = profile.id
    join auth.mfa_factors as factor on factor.user_id = account.id
    where profile.id = target_profile_id and account.email_confirmed_at is not null and factor.status = 'verified'
  ) then
    raise exception 'The intended account needs a completed profile, confirmed email and verified MFA factor'
      using errcode = '23514';
  end if;

  insert into public.platform_admins (profile_id) values (target_profile_id);
  insert into private.audit_events (action, actor_database_role, subject_profile_id, reason)
  values ('platform_admin.bootstrapped', current_user, target_profile_id, btrim(grant_reason));
end;
$$;

revoke all on function private.bootstrap_platform_admin(uuid, text) from public, anon, authenticated, service_role;
