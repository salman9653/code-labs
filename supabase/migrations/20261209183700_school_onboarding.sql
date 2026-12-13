alter table public.profiles drop constraint profiles_role_check, drop constraint profiles_phone_required_for_non_students;
alter table public.profiles
  add check (role in ('parent','student','teacher','coordinator','admin','member')),
  add check (role in ('student','member') or phone_number is not null);
alter policy profiles_create_own_public_role on public.profiles
  with check (id=(select auth.uid()) and role='parent');
alter table public.organizations add column logo_url text, add column description text;
grant select (logo_url, description) on public.organizations to authenticated;

create table public.organization_verifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations,
  submitted_by uuid not null references public.profiles,
  evidence text not null check (length(evidence) between 10 and 2000),
  status text not null default 'pending' check (status in ('pending','approved','changes_requested','declined')),
  feedback text, reviewed_by uuid references public.profiles,
  created_at timestamptz not null default now(), reviewed_at timestamptz
);
create unique index current_school_review on public.organization_verifications (organization_id) where status = 'pending';

create table public.school_roster_students (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations,
  school_ref text not null check (length(school_ref) between 1 and 100),
  name text not null check (length(name) between 1 and 100),
  grade text not null check (length(grade) between 1 and 80),
  active boolean not null default true,
  unique (organization_id, school_ref), unique (organization_id, id)
);
create table private.school_roster_guardians (
  roster_id uuid not null references public.school_roster_students on delete cascade,
  email text not null check (length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  primary key (roster_id, email)
);
create table public.learner_school_links (
  organization_id uuid not null,
  roster_id uuid not null,
  learner_id uuid not null references public.students,
  verified_by uuid not null references public.profiles,
  verified_at timestamptz not null default now(),
  primary key (organization_id, learner_id), unique (roster_id),
  foreign key (organization_id, roster_id) references public.school_roster_students (organization_id, id)
);
create index learner_school_links_learner_idx on public.learner_school_links (learner_id);

-- An unguessable reference starts mailbox verification. The reference itself grants no access.
create table private.enrollment_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations,
  learner_id uuid references public.students,
  role text not null check (role in ('school_admin','teacher','student')),
  email text not null check (length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  created_by uuid not null references public.profiles,
  accepted_by uuid references public.profiles, revoked_at timestamptz,
  expires_at timestamptz not null default now() + interval '7 days',
  check ((role = 'student' and learner_id is not null and organization_id is null)
      or (role in ('school_admin','teacher') and organization_id is not null and learner_id is null))
);
create table private.mailbox_challenges (
  account_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null,
  purpose text not null check (purpose in ('school','invite')),
  target_id uuid not null, email text not null,
  digest text not null, attempts int not null default 0,
  created_at timestamptz not null default now(), expires_at timestamptz not null,
  verified_at timestamptz, used_at timestamptz,
  primary key (account_id, session_id, purpose, target_id, email)
);
create index mail_challenges_recent on private.mailbox_challenges (email, created_at);
alter table private.audit_events add column organization_id uuid, add column actor_profile_id uuid;

create function private.actor()
returns uuid language sql stable set search_path = ''
return case when coalesce(auth.jwt() ->> 'is_anonymous','false') <> 'true' then auth.uid() end;

create function private.platform_access()
returns boolean language sql stable security definer set search_path = ''
return coalesce(private.has_active_mfa_session(), false) and exists (
  select 1 from public.platform_admins where profile_id = private.actor() and revoked_at is null
);

create function private.manages_learner(learner uuid)
returns boolean language sql stable security definer set search_path = ''
return exists (select 1 from public.learner_guardians
  where learner_id = learner and guardian_profile_id = private.actor() and revoked_at is null);

create function private.reads_learner(learner uuid)
returns boolean language sql stable security definer set search_path = ''
return private.manages_learner(learner) or exists (
  select 1 from public.students where id = learner and profile_id = private.actor()
);

alter table public.organization_verifications enable row level security;
alter table public.school_roster_students enable row level security;
alter table public.learner_school_links enable row level security;
alter table private.school_roster_guardians enable row level security;
alter table private.mailbox_challenges enable row level security;
alter table private.enrollment_invitations enable row level security;
revoke all on public.organization_verifications, public.school_roster_students, public.learner_school_links,
  private.school_roster_guardians, private.mailbox_challenges, private.enrollment_invitations from public, anon, authenticated, service_role;
grant select (id, organization_id, status, feedback, created_at, reviewed_at) on public.organization_verifications to authenticated;
grant select on public.learner_school_links, public.school_roster_students to authenticated;
create policy own_school_reviews on public.organization_verifications for select to authenticated
  using ((select private.has_organization_role(organization_id,'school_admin')));
create policy own_school_roster on public.school_roster_students for select to authenticated
  using ((select private.has_organization_role(organization_id,'school_admin')));
create policy own_school_links on public.learner_school_links for select to authenticated
  using (private.reads_learner(learner_id) or private.has_organization_role(organization_id,'school_admin'));

create function private.school_brand(school_slug text)
returns jsonb language sql stable security definer set search_path = ''
as $$ select jsonb_build_object('id',id,'name',name,'slug',slug,'logo_url',logo_url,'description',description)
  from public.organizations where slug=school_slug and kind='school' and status='active' $$;
create function public.school_brand(school_slug text)
returns jsonb language sql stable set search_path = '' return private.school_brand(school_slug);

create function private.workspace_account()
returns jsonb language sql stable security definer set search_path = ''
as $$ select jsonb_build_object(
  'platform_assigned',exists(select 1 from public.platform_admins where profile_id=private.actor() and revoked_at is null),
  'platform_access',private.platform_access()
) $$;
create function public.workspace_account()
returns jsonb language sql stable set search_path = '' return private.workspace_account();

create function private.school_overview(school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.has_organization_role(school, 'school_admin') then raise exception 'School administrator required' using errcode='42501'; end if;
  return jsonb_build_object(
    'roster', coalesce((select jsonb_agg(to_jsonb(r) || jsonb_build_object('emails',
      (select jsonb_agg(g.email order by g.email) from private.school_roster_guardians g where g.roster_id=r.id)) order by r.name)
      from public.school_roster_students r where r.organization_id=school),'[]'),
    'staff', coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'profile_id',m.profile_id,'name',p.display_name,'role',m.role,'revoked_at',m.revoked_at))
      from public.organization_memberships m join public.profiles p on p.id=m.profile_id where m.organization_id=school),'[]'),
    'invites', coalesce((select jsonb_agg(to_jsonb(i) - 'created_by' order by i.expires_at desc)
      from private.enrollment_invitations i where i.organization_id=school),'[]')
  );
end $$;
create function public.school_overview(school uuid)
returns jsonb language sql stable set search_path = '' return private.school_overview(school);

create function private.platform_reviews()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.platform_access() then raise exception 'Platform MFA required' using errcode='42501'; end if;
  return jsonb_build_object('organizations',coalesce((select jsonb_agg(to_jsonb(o) || jsonb_build_object('review',
    (select to_jsonb(v) from public.organization_verifications v where v.organization_id=o.id order by v.created_at desc limit 1))
    order by o.created_at desc) from public.organizations o),'[]'),
    'audit',coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at desc)
      from (select * from private.audit_events order by created_at desc limit 30) a),'[]'));
end $$;
create function public.platform_reviews()
returns jsonb language sql stable set search_path = '' return private.platform_reviews();

create function private.school_command(op text, data jsonb)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor_id uuid := private.actor();
  school uuid := nullif(data->>'organization_id','')::uuid;
  ref uuid := nullif(data->>'id','')::uuid;
  mail text := lower(btrim(data->>'email'));
  item jsonb;
  roster uuid;
  review public.organization_verifications%rowtype;
  kind text := data->>'role';
  current_state text;
begin
  if actor_id is null then raise exception 'Sign in required' using errcode='42501'; end if;
  if op = 'create' then
    if not exists(select 1 from auth.users where id=actor_id and email_confirmed_at is not null) then
      raise exception 'Verify your account email before creating a school';
    end if;
    insert into public.profiles(id,display_name,role) values(actor_id,btrim(data->>'display_name'),'member') on conflict(id) do nothing;
    insert into public.organizations(slug,name,kind,created_by_profile_id,timezone)
      values(lower(btrim(data->>'slug')),btrim(data->>'name'),'school',actor_id,'Asia/Kolkata')
      on conflict(slug) do nothing returning id into school;
    if school is null then
      select id into school from public.organizations where slug=lower(btrim(data->>'slug')) and created_by_profile_id=actor_id;
      if school is null then raise exception 'That school URL is already in use'; end if;
    else insert into public.organization_memberships(organization_id,profile_id,role) values(school,actor_id,'school_admin');
    end if;
    return school;
  elsif op = 'review' then
    if not private.platform_access() then raise exception 'Platform MFA required' using errcode='42501'; end if;
    select * into review from public.organization_verifications where id=ref and status='pending' for update;
    if not found or coalesce(data->>'decision','') not in ('approved','changes_requested','declined') then raise exception 'Choose a pending review and decision'; end if;
    update public.organization_verifications set status=data->>'decision', reviewed_by=actor_id, reviewed_at=now(), feedback=left(data->>'feedback',1000) where id=ref;
    if data->>'decision'='approved' then
      update public.organizations set status='active' where id=review.organization_id and status='draft';
    end if;
    insert into private.audit_events (action,actor_database_role,subject_profile_id,reason,organization_id,actor_profile_id)
      values ('school.reviewed',current_user,review.submitted_by,data->>'decision',review.organization_id,actor_id);
    return review.organization_id;
  elsif op = 'school_status' then
    if not private.platform_access() or coalesce(data->>'status','') not in ('active','suspended') then raise exception 'Platform MFA required' using errcode='42501'; end if;
    update public.organizations set status=data->>'status' where id=school and kind='school'
      and status in ('active','suspended') returning created_by_profile_id into ref;
    if not found then raise exception 'Only reviewed schools can be suspended or reactivated'; end if;
    insert into private.audit_events (action,actor_database_role,subject_profile_id,reason,organization_id,actor_profile_id)
      values ('school.status',current_user,coalesce(ref,actor_id),data->>'status',school,actor_id);
    return school;
  elsif op = 'invite_student' then
    ref := (data->>'learner_id')::uuid;
    if not private.manages_learner(ref) or exists(select 1 from public.students where id=ref and profile_id is not null) then
      raise exception 'Choose a learner you manage who has no login' using errcode='42501';
    end if;
    update private.enrollment_invitations set revoked_at=now() where learner_id=ref and accepted_by is null and revoked_at is null;
    insert into private.enrollment_invitations (learner_id,role,email,created_by) values(ref,'student',mail,actor_id) returning id into ref;
    return ref;
  elsif op = 'add_learner' then
    if not exists(select 1 from public.profiles where id=actor_id)
      or exists(select 1 from public.students where profile_id=actor_id) then
      raise exception 'A guardian profile is required' using errcode='42501';
    end if;
    insert into public.students (parent_profile_id,display_name,class) values(actor_id,btrim(data->>'name'),btrim(data->>'grade')) returning id into ref;
    return ref;
  end if;
  if not private.has_organization_role(school,'school_admin') then raise exception 'School administrator required' using errcode='42501'; end if;
  select status into current_state from public.organizations where id=school;
  if current_state not in ('draft','active') then raise exception 'This school is not available for changes'; end if;
  case op
    when 'branding' then
      if coalesce(data->>'logo_url','') <> '' and (data->>'logo_url' !~ '^https://[^[:space:]]+$' or length(data->>'logo_url')>500) then raise exception 'Use a valid HTTPS logo URL'; end if;
      update public.organizations set name=btrim(data->>'name'), logo_url=nullif(data->>'logo_url',''),
        description=left(data->>'description',1200) where id=school;
    when 'submit_review' then
      if current_state <> 'draft' then raise exception 'Only draft schools can submit a review'; end if;
      insert into public.organization_verifications(organization_id,submitted_by,evidence) values(school,actor_id,btrim(data->>'evidence'));
    when 'invite_staff' then
      if kind is null or kind not in ('teacher','school_admin') then raise exception 'Choose a staff role'; end if;
      update private.enrollment_invitations set revoked_at=now() where organization_id=school and role=kind and email=mail and accepted_by is null and revoked_at is null;
      insert into private.enrollment_invitations(organization_id,role,email,created_by) values(school,kind,mail,actor_id) returning id into ref;
      return ref;
    when 'revoke_invite' then
      update private.enrollment_invitations set revoked_at=now() where id=ref and organization_id=school and accepted_by is null;
    when 'revoke_staff' then
      perform 1 from public.organizations where id=school for update;
      if not exists(select 1 from public.organization_memberships where organization_id=school and id<>ref and role='school_admin' and revoked_at is null) then
        if exists(select 1 from public.organization_memberships where id=ref and organization_id=school and role='school_admin') then raise exception 'Keep at least one school administrator'; end if;
      end if;
      update public.organization_memberships set revoked_at=now() where id=ref and organization_id=school and revoked_at is null;
    when 'roster_import' then
      if current_state <> 'active' then raise exception 'Approval is required before adding the roster'; end if;
      if jsonb_typeof(data->'items') is distinct from 'array' or jsonb_array_length(data->'items') not between 1 and 100 then raise exception 'Enter between 1 and 100 roster records'; end if;
      for item in select value from jsonb_array_elements(data->'items') loop
        insert into public.school_roster_students(organization_id,school_ref,name,grade)
          values(school,btrim(item->>'ref'),btrim(item->>'name'),btrim(item->>'grade'))
          on conflict (organization_id, school_ref) do update set name=excluded.name,grade=excluded.grade,active=true returning id into roster;
        delete from private.school_roster_guardians where roster_id=roster;
        insert into private.school_roster_guardians values(roster,lower(btrim(item->>'email')));
      end loop;
    when 'disable_roster' then
      update public.school_roster_students set active=false where id=ref and organization_id=school;
    else raise exception 'Unknown school operation';
  end case;
  return school;
end $$;
create function public.school_command(op text,data jsonb)
returns uuid language sql set search_path = '' return private.school_command(op,data);

create function private.mailbox_command(op text, account uuid, sid uuid, intent text, target uuid, address text, proof text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare challenge private.mailbox_challenges%rowtype;
begin
  if not exists(select 1 from auth.sessions where id=sid and user_id=account and (not_after is null or not_after>now())) then return false; end if;
  if proof is null or proof !~ '^[0-9a-f]{64}$' or address is null or length(address)>254 then return false; end if;
  if op = 'issue' then
    perform pg_advisory_xact_lock(hashtextextended(account::text,0));
    perform pg_advisory_xact_lock(hashtextextended('mail:'||address,0));
    if (select count(*) from private.mailbox_challenges where account_id=account and created_at>now()-interval '15 minutes')>=8
      or exists(select 1 from private.mailbox_challenges where (account_id=account or email=address) and created_at>now()-interval '45 seconds') then return false; end if;
    if intent='school' and not exists(select 1 from public.school_roster_students r join public.organizations o on o.id=r.organization_id
      join private.school_roster_guardians g on g.roster_id=r.id where r.organization_id=target and r.active and o.status='active' and g.email=address) then return false;
    elsif intent='invite' and not exists(select 1 from private.enrollment_invitations where id=target and email=address and expires_at>now() and revoked_at is null and accepted_by is null) then return false;
    elsif intent not in ('school','invite') then return false; end if;
    insert into private.mailbox_challenges (account_id,session_id,purpose,target_id,email,digest,expires_at)
      values(account,sid,intent,target,address,proof,now()+interval '10 minutes')
      on conflict (account_id,session_id,purpose,target_id,email) do update
        set digest=excluded.digest,expires_at=excluded.expires_at,created_at=now(),attempts=0,verified_at=null,used_at=null;
    return true;
  elsif op = 'verify' then
    select * into challenge from private.mailbox_challenges where account_id=account and session_id=sid
      and purpose=intent and target_id=target and email=address for update;
    if not found or challenge.attempts>=5 or challenge.expires_at<=now() or challenge.used_at is not null then return false; end if;
    update private.mailbox_challenges set attempts=attempts+1,verified_at=case when digest=proof then now() else null end
      where account_id=account and session_id=sid and purpose=intent and target_id=target and email=address;
    return challenge.digest=proof;
  end if;
  return false;
end $$;
create function public.mailbox_command(op text, account uuid, sid uuid, intent text, target uuid, address text, proof text)
returns boolean language sql set search_path = '' return private.mailbox_command(op,account,sid,intent,target,address,proof);

create function private.claim_school(school uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$ select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'name',r.name,'grade',r.grade) order by r.name),'[]')
  from public.school_roster_students r join public.organizations o on o.id=r.organization_id
  where r.organization_id=school and r.active and o.status='active'
    and not exists(select 1 from public.learner_school_links l where l.roster_id=r.id)
    and exists(select 1 from private.mailbox_challenges c join private.school_roster_guardians g on g.email=c.email
      where g.roster_id=r.id and c.account_id=private.actor() and c.session_id::text=auth.jwt()->>'session_id'
        and c.purpose='school' and c.target_id=school and c.verified_at is not null and c.expires_at>now()) $$;
create function public.claim_school(school uuid)
returns jsonb language sql stable set search_path = '' return private.claim_school(school);

create function private.accept_workspace_link(intent text, target uuid, record_id uuid, existing_learner uuid, display_name text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  account uuid := private.actor();
  sid text := auth.jwt()->>'session_id';
  invitation private.enrollment_invitations%rowtype;
  roster public.school_roster_students%rowtype;
  learner uuid := existing_learner;
begin
  if account is null or sid is null then raise exception 'Sign in required' using errcode='42501'; end if;
  if intent='school' then
    select r.* into roster from public.school_roster_students r join public.organizations o on o.id=r.organization_id
      where r.id=record_id and r.organization_id=target and r.active and o.status='active' for update of r;
    if not found or not exists(select 1 from private.school_roster_guardians g join private.mailbox_challenges c on c.email=g.email
      where g.roster_id=record_id and c.account_id=account and c.session_id::text=sid and c.purpose='school'
        and c.target_id=target and c.verified_at is not null and c.expires_at>now()) then raise exception 'Verify the guardian email for this learner'; end if;
    if not exists(select 1 from public.profiles where id=account and role in ('parent','member')) then raise exception 'Set up your guardian profile first'; end if;
    if learner is null then
      insert into public.students (parent_profile_id,display_name,class) values(account,roster.name,roster.grade) returning id into learner;
    elsif not exists(select 1 from public.students s left join public.profiles p on p.id=s.profile_id
      where s.id=learner and private.manages_learner(s.id)
        and lower(btrim(coalesce(s.display_name,p.display_name)))=lower(btrim(roster.name))) then
      raise exception 'Choose a learner you manage whose name matches the school record';
    end if;
    insert into public.learner_school_links (organization_id,roster_id,learner_id,verified_by) values(target,record_id,learner,account)
      on conflict (roster_id) do nothing;
    if not found then raise exception 'This school record is already linked'; end if;
    return learner;
  elsif intent='invite' then
    select * into invitation from private.enrollment_invitations where id=target and expires_at>now()
      and revoked_at is null and accepted_by is null for update;
    if not found then raise exception 'This invitation has expired or was already used'; end if;
    update private.mailbox_challenges set used_at=now() where account_id=account and session_id::text=sid and purpose='invite'
      and target_id=target and email=invitation.email and verified_at is not null and expires_at>now() and used_at is null;
    if not found then raise exception 'Verify the email invited to this account'; end if;
    insert into public.profiles(id,display_name,role) values(account,btrim(display_name),'member') on conflict(id) do nothing;
    if invitation.role='student' then
      if not exists(select 1 from public.learner_guardians where learner_id=invitation.learner_id and guardian_profile_id=invitation.created_by
        and revoked_at is null and guardian_profile_id<>account) then raise exception 'This guardian no longer manages the learner'; end if;
      update public.students set profile_id=account where id=invitation.learner_id and profile_id is null;
      if not found then raise exception 'This learner already has a login'; end if;
    else
      if not exists(select 1 from public.organizations where id=invitation.organization_id and status in ('draft','active')) then raise exception 'School is unavailable'; end if;
      insert into public.organization_memberships(organization_id,profile_id,role) values(invitation.organization_id,account,invitation.role)
        on conflict(organization_id,profile_id,role) do update set revoked_at=null,granted_at=now(),requires_legacy_teacher_session=false;
    end if;
    update private.enrollment_invitations set accepted_by=account where id=target;
    return coalesce(invitation.learner_id,invitation.organization_id);
  end if;
  raise exception 'Unknown link';
end $$;
create function public.accept_workspace_link(intent text,target uuid,record_id uuid,existing_learner uuid,display_name text)
returns uuid language sql set search_path='' return private.accept_workspace_link(intent,target,record_id,existing_learner,display_name);

create function private.guardian_invites()
returns jsonb language sql stable security definer set search_path=''
as $$ select coalesce(jsonb_agg(jsonb_build_object('id',id,'learner_id',learner_id,'email',email,'expires_at',expires_at)
    order by expires_at desc),'[]') from private.enrollment_invitations
  where created_by=private.actor() and role='student' and revoked_at is null and accepted_by is null and expires_at>now()
    and private.manages_learner(learner_id) $$;
create function public.guardian_invites()
returns jsonb language sql stable set search_path='' return private.guardian_invites();

revoke all on function private.actor(), private.platform_access(), private.manages_learner(uuid), private.reads_learner(uuid),
  private.school_brand(text), public.school_brand(text), private.workspace_account(), public.workspace_account(),
  private.school_overview(uuid), public.school_overview(uuid), private.platform_reviews(), public.platform_reviews(),
  private.school_command(text,jsonb), public.school_command(text,jsonb),
  private.mailbox_command(text,uuid,uuid,text,uuid,text,text), public.mailbox_command(text,uuid,uuid,text,uuid,text,text),
  private.claim_school(uuid), public.claim_school(uuid), private.accept_workspace_link(text,uuid,uuid,uuid,text),
  public.accept_workspace_link(text,uuid,uuid,uuid,text), private.guardian_invites(), public.guardian_invites() from public,anon,authenticated,service_role;
grant execute on function private.school_brand(text), public.school_brand(text) to anon,authenticated;
grant execute on function private.reads_learner(uuid), private.workspace_account(), public.workspace_account(),
  private.school_overview(uuid), public.school_overview(uuid), private.platform_reviews(), public.platform_reviews(),
  private.school_command(text,jsonb), public.school_command(text,jsonb), private.claim_school(uuid), public.claim_school(uuid),
  private.accept_workspace_link(text,uuid,uuid,uuid,text), public.accept_workspace_link(text,uuid,uuid,uuid,text),
  private.guardian_invites(), public.guardian_invites() to authenticated;
grant execute on function private.mailbox_command(text,uuid,uuid,text,uuid,text,text),
  public.mailbox_command(text,uuid,uuid,text,uuid,text,text) to service_role;
