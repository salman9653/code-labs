create table public.students (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  class text not null check (char_length(btrim(class)) between 1 and 80),
  created_at timestamptz not null default now()
);

alter table public.students enable row level security;
revoke all on public.students from public, anon, authenticated;
grant select on public.students to authenticated;
grant insert (profile_id, class) on public.students to authenticated;

create policy students_read_own on public.students
  for select to authenticated
  using (profile_id = (select auth.uid()));

create policy students_create_own on public.students
  for insert to authenticated
  with check (
    profile_id = (select auth.uid())
    and exists (
      select 1 from public.profiles
      where id = students.profile_id and role = 'student'
    )
  );

-- Check at commit so a student profile and its learner row can be created together.
create function public.require_linked_student()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not exists (select 1 from public.students where profile_id = new.id) then
    raise exception 'Student profiles require a linked student record' using errcode = '23514';
  end if;
  return null;
end;
$$;

revoke execute on function public.require_linked_student() from public, anon, authenticated;
create constraint trigger profiles_require_linked_student
  after insert or update of role on public.profiles
  deferrable initially deferred
  for each row
  when (new.role = 'student')
  execute function public.require_linked_student();

create function public.complete_signup_profile(
  account_role text,
  account_name text,
  contact_phone text,
  learner_class text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
begin
  if account_id is null then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;

  insert into public.profiles (id, display_name, role, phone_number)
  values (account_id, btrim(account_name), account_role, contact_phone)
  on conflict (id) do nothing;

  -- A repeat submission leaves the existing account and learner details intact.
  if found and account_role = 'student' then
    insert into public.students (profile_id, class)
    values (account_id, btrim(learner_class));
  end if;
end;
$$;

revoke execute on function public.complete_signup_profile(text, text, text, text) from public, anon, authenticated;
grant execute on function public.complete_signup_profile(text, text, text, text) to authenticated;
