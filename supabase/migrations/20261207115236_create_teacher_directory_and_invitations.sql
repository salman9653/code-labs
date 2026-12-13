create table public.teachers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete restrict,
  email text not null unique,
  pending_display_name text,
  pending_phone_number text,
  invite_started_at timestamptz,
  invited_at timestamptz,
  invite_accepted_at timestamptz,
  invited_auth_user_id uuid unique references auth.users(id) on delete restrict,
  activation_session_id uuid,
  activated_at timestamptz,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint teachers_email_normalized
    check (email = lower(btrim(email)) and char_length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  constraint teachers_pending_details
    check (
      (profile_id is null and pending_display_name is not null and pending_phone_number is not null)
      or
      (profile_id is not null and pending_display_name is null and pending_phone_number is null and invited_at is not null)
    ),
  constraint teachers_pending_name_length
    check (char_length(btrim(pending_display_name)) between 1 and 100),
  constraint teachers_pending_phone_format
    check (pending_phone_number ~ '^\+[1-9][0-9]{7,14}$'),
  constraint teachers_invitation_links
    check (
      (invited_at is null) = (invited_auth_user_id is null)
      and (invite_accepted_at is null) = (activation_session_id is null)
      and (activation_session_id is null or invited_at is not null)
      and (profile_id is null) = (activated_at is null)
      and (profile_id is null or profile_id = invited_auth_user_id)
    )
);

create index teachers_created_by_idx on public.teachers (created_by);
create index teachers_created_at_idx on public.teachers (created_at desc);

alter table public.teachers enable row level security;
revoke all on table public.teachers from public, anon, authenticated;
grant select (id, email, pending_display_name, pending_phone_number, profile_id, invited_at, invite_accepted_at, created_at)
  on table public.teachers to authenticated;
grant insert (email, pending_display_name, pending_phone_number) on public.teachers to authenticated;
grant select, update on table public.teachers to service_role;

create schema if not exists private;

create function private.can_manage_teachers()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke all on function private.can_manage_teachers() from public;
grant execute on function private.can_manage_teachers() to authenticated;

create policy profiles_admin_read_teachers on public.profiles
  for select to authenticated
  using (role = 'teacher' and (select private.can_manage_teachers()));

-- Public email signup in this project can skip email confirmation. A session
-- issued before a teacher completes activation must not inherit the staff role.
create function private.current_teacher_session_is_allowed()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.teachers as teacher
    join auth.sessions as session on session.user_id = teacher.profile_id
    where teacher.profile_id = (select auth.uid())
      and session.id = nullif((select auth.jwt()) ->> 'session_id', '')::uuid
      and (session.id = teacher.activation_session_id or session.created_at >= teacher.activated_at)
  );
$$;

revoke all on function private.current_teacher_session_is_allowed() from public;
grant execute on function private.current_teacher_session_is_allowed() to authenticated;

create policy profiles_teacher_session_required on public.profiles
  as restrictive for select to authenticated
  using (
    role <> 'teacher' or id <> (select auth.uid()) or (select private.current_teacher_session_is_allowed())
  );

create policy teachers_admin_read on public.teachers
  for select to authenticated
  using ((select private.can_manage_teachers()));

create policy teachers_admin_create on public.teachers
  for insert to authenticated
  with check (
    (select private.can_manage_teachers())
    and created_by = (select auth.uid())
    and profile_id is null
    and invited_at is null
  );

create function public.record_teacher_invite_acceptance(invite_email text, account_id uuid, session_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.teachers
  set invited_at = coalesce(invited_at, now()),
      invited_auth_user_id = account_id,
      invite_accepted_at = coalesce(invite_accepted_at, now()),
      activation_session_id = session_id
  where email = invite_email
    and invite_started_at is not null
    and profile_id is null
    and (invited_auth_user_id is null or invited_auth_user_id = account_id);
  return found;
end;
$$;

create function public.activate_teacher(account_id uuid, session_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  teacher public.teachers%rowtype;
begin
  select * into teacher
  from public.teachers
  where invited_auth_user_id = account_id
  for update;

  if not found then
    return false;
  end if;
  if teacher.profile_id = account_id then
    return true;
  end if;
  if session_id is null or teacher.activation_session_id is distinct from session_id then
    return false;
  end if;

  insert into public.profiles (id, display_name, role, phone_number)
  values (account_id, teacher.pending_display_name, 'teacher', teacher.pending_phone_number)
  on conflict (id) do nothing;
  if not found then
    return false;
  end if;

  update public.teachers
  set profile_id = account_id,
      pending_display_name = null,
      pending_phone_number = null,
      activated_at = now()
  where id = teacher.id;
  return true;
end;
$$;

revoke all on function public.record_teacher_invite_acceptance(text, uuid, uuid) from public, anon, authenticated;
revoke all on function public.activate_teacher(uuid, uuid) from public, anon, authenticated;
grant execute on function public.record_teacher_invite_acceptance(text, uuid, uuid) to service_role;
grant execute on function public.activate_teacher(uuid, uuid) to service_role;
