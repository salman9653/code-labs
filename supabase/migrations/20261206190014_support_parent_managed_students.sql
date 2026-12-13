-- A learner may have a login, a parent account, or both.
alter table public.students
  alter column profile_id drop not null,
  add column parent_profile_id uuid references public.profiles(id) on delete restrict,
  add column display_name text,
  add constraint students_require_account_link
    check (profile_id is not null or parent_profile_id is not null),
  add constraint students_distinct_account_links
    check (profile_id is distinct from parent_profile_id),
  add constraint students_display_name_length
    check (display_name is null or char_length(btrim(display_name)) between 1 and 100),
  add constraint students_require_parent_managed_name
    check (parent_profile_id is null or display_name is not null);

-- Account removal must explicitly resolve any related learner records.
alter table public.students
  drop constraint students_profile_id_fkey,
  add constraint students_profile_id_fkey
    foreign key (profile_id) references public.profiles(id) on delete restrict;

create index students_parent_profile_id_idx on public.students (parent_profile_id);

grant insert (parent_profile_id, display_name) on public.students to authenticated;

alter policy students_read_own on public.students
  using (
    (
      profile_id = (select auth.uid())
      and (select role from public.profiles where id = (select auth.uid())) = 'student'
    )
    or (
      parent_profile_id = (select auth.uid())
      and (select role from public.profiles where id = (select auth.uid())) = 'parent'
    )
  );

alter policy students_create_own on public.students
  with check (
    profile_id = (select auth.uid())
    and parent_profile_id is null
    and (select role from public.profiles where id = (select auth.uid())) = 'student'
  );

create policy students_create_parent_managed on public.students
  for insert to authenticated
  with check (
    parent_profile_id = (select auth.uid())
    and profile_id is null
    and (select role from public.profiles where id = (select auth.uid())) = 'parent'
  );
