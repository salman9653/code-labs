create table public.course_templates (
  id uuid primary key default gen_random_uuid(), title text not null check(length(title) between 1 and 160),
  archived_at timestamptz
);
create table public.course_template_versions (
  id uuid primary key default gen_random_uuid(), template_id uuid not null references public.course_templates,
  version int not null, summary text not null check(length(summary) between 1 and 3000),
  published_at timestamptz not null default now(), unique(template_id,version)
);
create table public.courses (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations,
  title text not null check(length(title) between 1 and 160),
  summary text not null check(length(summary) between 1 and 3000),
  level text not null check(length(level) between 1 and 80),
  price_minor integer not null check(price_minor between 0 and 100000000),
  currency text not null default 'INR' check(currency='INR'),
  audience text not null check(audience in ('public','school')),
  status text not null default 'draft' check(status in ('draft','published','archived')),
  template_version_id uuid references public.course_template_versions, unique(organization_id,id)
);
create table public.batches (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, course_id uuid not null,
  label text not null check(length(label) between 1 and 100),
  audience text not null check(audience in ('public','school')),
  status text not null default 'draft' check(status in ('draft','published','closed')),
  capacity int not null check(capacity between 1 and 500),
  opens_at timestamptz, closes_at timestamptz, curriculum_snapshot text,
  check(opens_at is null or closes_at is null or opens_at<closes_at),
  foreign key(organization_id,course_id) references public.courses(organization_id,id),
  unique(organization_id,id)
);
create table public.batch_teachers (
  organization_id uuid not null, batch_id uuid not null, profile_id uuid not null references public.profiles,
  primary key(batch_id,profile_id), foreign key(organization_id,batch_id) references public.batches(organization_id,id)
);
create table public.class_sessions (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, batch_id uuid not null,
  title text not null check(length(title) between 1 and 160), starts_at timestamptz not null, ends_at timestamptz not null,
  status text not null default 'scheduled' check(status in ('scheduled','cancelled')),
  change_note text, changed_at timestamptz, check(starts_at<ends_at),
  foreign key(organization_id,batch_id) references public.batches(organization_id,id), unique(batch_id,id)
);
create table public.session_join_details (
  session_id uuid primary key references public.class_sessions on delete cascade,
  meeting_url text not null check(meeting_url ~ '^https://[^[:space:]]+$' and length(meeting_url)<=2000)
);
create table public.enrollments (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, batch_id uuid not null,
  learner_id uuid not null references public.students,
  booked_by uuid not null references public.profiles, status text not null default 'active' check(status in ('active','withdrawn')),
  booked_at timestamptz not null default now(),
  unique(batch_id,learner_id), unique(batch_id,id),
  foreign key(organization_id,batch_id) references public.batches(organization_id,id)
);
create table public.attendance (
  session_id uuid not null, enrollment_id uuid not null, batch_id uuid not null,
  status text not null check(status in ('present','absent','excused')),
  marked_by uuid not null references public.profiles, updated_at timestamptz not null default now(),
  primary key(session_id,enrollment_id),
  foreign key(batch_id,session_id) references public.class_sessions(batch_id,id),
  foreign key(batch_id,enrollment_id) references public.enrollments(batch_id,id)
);
create table public.enrollment_feedback (
  id uuid primary key default gen_random_uuid(), enrollment_id uuid not null references public.enrollments,
  author_id uuid not null references public.profiles, message text not null check(length(message) between 1 and 2000),
  created_at timestamptz not null default now()
);
create table public.support_cases (
  id uuid primary key default gen_random_uuid(), enrollment_id uuid not null references public.enrollments,
  created_by uuid not null references public.profiles, message text not null check(length(message) between 1 and 2000),
  status text not null default 'open' check(status in ('open','resolved')),
  answer text, created_at timestamptz not null default now()
);
create index courses_org_idx on public.courses(organization_id);
create index batches_course_idx on public.batches(course_id);
create index batch_teachers_profile_idx on public.batch_teachers(profile_id);
create index class_sessions_schedule_idx on public.class_sessions(batch_id,starts_at);
create index enrollments_learner_idx on public.enrollments(learner_id);
create index support_cases_enrollment_idx on public.support_cases(enrollment_id);
create index enrollment_feedback_enrollment_idx on public.enrollment_feedback(enrollment_id);

create function private.school_eligible(school uuid, learner uuid default null)
returns boolean language sql stable security definer set search_path=''
return exists(select 1 from public.learner_school_links l
  join public.school_roster_students r on r.id=l.roster_id and r.active
  where l.organization_id=school and (learner is null or l.learner_id=learner) and private.reads_learner(l.learner_id));

-- Commerce replaces this helper with the subscription check in the next migration.
create function private.organization_can_publish(org uuid)
returns boolean language sql stable security definer set search_path=''
return exists(select 1 from public.organizations where id=org and status='active');

create function private.is_batch_staff(batch uuid)
returns boolean language sql stable security definer set search_path=''
return exists(select 1 from public.batches b join public.organizations o on o.id=b.organization_id
  where b.id=batch and o.status not in ('suspended','archived') and (
    private.has_organization_role(b.organization_id,'school_admin')
    or (private.has_organization_role(b.organization_id,'teacher') and exists(
      select 1 from public.batch_teachers t where t.batch_id=b.id and t.profile_id=private.actor()))
  ));

create function private.has_batch_enrollment(batch uuid)
returns boolean language sql stable security definer set search_path=''
return exists(select 1 from public.enrollments where batch_id=batch and private.reads_learner(learner_id));

create function private.has_active_batch_enrollment(batch uuid)
returns boolean language sql stable security definer set search_path=''
return exists(select 1 from public.enrollments e join public.organizations o on o.id=e.organization_id
  where e.batch_id=batch and e.status='active' and o.status='active' and private.reads_learner(e.learner_id));

create function private.listed_batch(batch uuid)
returns boolean language sql stable security definer set search_path=''
return exists(select 1 from public.batches b join public.courses c on c.id=b.course_id
  where b.id=batch and b.status='published' and c.status='published' and private.organization_can_publish(b.organization_id)
    and ((b.audience='public' and c.audience='public') or private.school_eligible(b.organization_id)));

create function private.reads_course(course uuid)
returns boolean language sql stable security definer set search_path=''
return exists(select 1 from public.courses c where c.id=course and (
  private.has_organization_role(c.organization_id,'school_admin') or exists(select 1 from public.batches b
    where b.course_id=course and (private.listed_batch(b.id) or private.has_batch_enrollment(b.id) or private.is_batch_staff(b.id)))
));

create function private.reads_enrollment(enrollment uuid)
returns boolean language sql stable security definer set search_path=''
return exists(select 1 from public.enrollments e where e.id=enrollment and
  (private.reads_learner(e.learner_id) or private.is_batch_staff(e.batch_id)));

alter table public.course_templates enable row level security;
alter table public.course_template_versions enable row level security;
alter table public.courses enable row level security;
alter table public.batches enable row level security;
alter table public.batch_teachers enable row level security;
alter table public.class_sessions enable row level security;
alter table public.session_join_details enable row level security;
alter table public.enrollments enable row level security;
alter table public.attendance enable row level security;
alter table public.enrollment_feedback enable row level security;
alter table public.support_cases enable row level security;
revoke all on public.course_templates,public.course_template_versions,public.courses,public.batches,public.batch_teachers,
  public.class_sessions,public.session_join_details,public.enrollments,public.attendance,public.enrollment_feedback,public.support_cases
  from public,anon,authenticated,service_role;
grant select on public.course_templates,public.course_template_versions,public.courses,public.batches,
  public.batch_teachers,public.class_sessions,public.session_join_details,public.enrollments,public.attendance,
  public.enrollment_feedback,public.support_cases to authenticated;

create policy template_read on public.course_templates for select to authenticated using (
  (select private.platform_access()) or (archived_at is null and exists(
    select 1 from public.organization_memberships where profile_id=(select auth.uid()) and role='school_admin' and revoked_at is null))
);
create policy template_version_read on public.course_template_versions for select to authenticated
  using (exists(select 1 from public.course_templates t where t.id=template_id));
create policy course_read on public.courses for select to authenticated using (private.reads_course(id));
create policy batch_read on public.batches for select to authenticated using (
  private.listed_batch(id) or private.has_batch_enrollment(id) or private.is_batch_staff(id));
create policy batch_teacher_read on public.batch_teachers for select to authenticated using (private.is_batch_staff(batch_id));
create policy session_read on public.class_sessions for select to authenticated using (
  private.has_batch_enrollment(batch_id) or private.is_batch_staff(batch_id));
create policy session_access_read on public.session_join_details for select to authenticated using (
  exists(select 1 from public.class_sessions s where s.id=session_id and s.status='scheduled'
    and (private.has_active_batch_enrollment(s.batch_id) or private.is_batch_staff(s.batch_id))));
create policy enrollments_read on public.enrollments for select to authenticated using (
  private.reads_learner(learner_id) or private.is_batch_staff(batch_id));
create policy attendance_read on public.attendance for select to authenticated using (private.reads_enrollment(enrollment_id));
create policy feedback_read on public.enrollment_feedback for select to authenticated using (private.reads_enrollment(enrollment_id));
create policy support_read on public.support_cases for select to authenticated
  using (created_by=private.actor() or private.platform_access() or exists(
    select 1 from public.enrollments e where e.id=enrollment_id and private.has_organization_role(e.organization_id,'school_admin')));

create function private.catalog_list(school uuid default null)
returns jsonb language sql stable security definer set search_path=''
as $$ select coalesce(jsonb_agg(x.item order by x.first_class nulls last),'[]') from (
  select jsonb_build_object('id',b.id,'label',b.label,'audience',b.audience,'course',c.title,'summary',c.summary,
    'school',o.name,'organization_id',o.id,'level',c.level,'price_minor',c.price_minor,
    'first_class',s.first_class,'time_zone',o.timezone,'opens_at',b.opens_at,'closes_at',b.closes_at,
    'available',greatest(0,b.capacity-(select count(*) from public.enrollments e where e.batch_id=b.id and e.status='active'))) as item,
    s.first_class from public.batches b join public.courses c on c.id=b.course_id join public.organizations o on o.id=b.organization_id
    left join lateral (select min(starts_at) filter(where starts_at>=now() and status='scheduled') as first_class
      from public.class_sessions where batch_id=b.id) s on true
  where b.status='published' and c.status='published' and private.organization_can_publish(o.id)
    and ((school is null and b.audience='public' and c.audience='public')
      or (school=o.id and private.school_eligible(o.id)))
  order by s.first_class nulls last,b.id limit 200
) x $$;
create function public.catalog_list(school uuid default null)
returns jsonb language sql stable set search_path='' return private.catalog_list(school);

create function private.batch_roster(batch uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
begin
  if not private.is_batch_staff(batch) then raise exception 'Batch access required' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'name',coalesce(s.display_name,p.display_name),
    'status',e.status) order by e.booked_at) from public.enrollments e join public.students s on s.id=e.learner_id
    left join public.profiles p on p.id=s.profile_id where e.batch_id=batch),'[]');
end $$;
create function public.batch_roster(batch uuid)
returns jsonb language sql stable set search_path='' return private.batch_roster(batch);

create function private.family_dashboard()
returns jsonb language sql stable security definer set search_path=''
as $$ select jsonb_build_object(
  'schools',coalesce((select jsonb_agg(to_jsonb(s) order by s.name) from (
    select distinct o.id,o.slug,o.name,o.status,exists(select 1 from public.learner_school_links l
      where l.organization_id=o.id and private.reads_learner(l.learner_id)) as linked
    from public.organizations o where exists(select 1 from public.enrollments e where e.organization_id=o.id and private.reads_learner(e.learner_id))
      or exists(select 1 from public.learner_school_links l where l.organization_id=o.id and private.reads_learner(l.learner_id))
  ) s),'[]'),
  'enrollments',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'learner_id',e.learner_id,'batch_id',b.id,'label',b.label,
    'course',c.title,'school',o.name,'organization_id',o.id,'status',e.status,
    'curriculum',b.curriculum_snapshot,
    'sessions',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'title',s.title,'starts_at',s.starts_at,'status',s.status,
      'change_note',s.change_note,'changed_at',s.changed_at,'meeting_url',case when e.status='active' and o.status='active' and s.status='scheduled' then j.meeting_url end)
      order by s.starts_at) from public.class_sessions s left join public.session_join_details j on j.session_id=s.id
      where s.batch_id=b.id),'[]'),
    'feedback',coalesce((select jsonb_agg(f.message order by f.created_at desc) from public.enrollment_feedback f where f.enrollment_id=e.id),'[]'))
    order by e.booked_at desc) from public.enrollments e join public.batches b on b.id=e.batch_id
    join public.courses c on c.id=b.course_id join public.organizations o on o.id=b.organization_id
    where private.reads_learner(e.learner_id)),'[]')
) $$;
create function public.family_dashboard()
returns jsonb language sql stable set search_path='' return private.family_dashboard();

create function private.class_command(op text,data jsonb)
returns uuid language plpgsql security definer set search_path=''
as $$
declare
  actor_id uuid := private.actor();
  school uuid := nullif(data->>'organization_id','')::uuid;
  ref uuid := nullif(data->>'id','')::uuid;
  batch_id_arg uuid := nullif(data->>'batch_id','')::uuid;
  teacher uuid := nullif(data->>'teacher_id','')::uuid;
  template uuid := nullif(data->>'template_id','')::uuid;
  edition uuid := nullif(data->>'template_version_id','')::uuid;
  selected_batch public.batches%rowtype;
  selected_course public.courses%rowtype;
  selected_enrollment public.enrollments%rowtype;
  zone text;
  org_status text;
  text_value text := btrim(data->>'message');
begin
  if actor_id is null then raise exception 'Sign in required' using errcode='42501'; end if;
  if op in ('template','archive_template') then
    if not private.platform_access() then raise exception 'Platform MFA required' using errcode='42501'; end if;
    if op='archive_template' then update public.course_templates set archived_at=now() where id=template; return template; end if;
    if template is null then insert into public.course_templates(title) values(btrim(data->>'title')) returning id into template;
    else perform 1 from public.course_templates where id=template and archived_at is null for update;
      if not found then raise exception 'Choose an active template'; end if;
    end if;
    insert into public.course_template_versions(template_id,version,summary)
      values(template,(select coalesce(max(version),0)+1 from public.course_template_versions where template_id=template),btrim(data->>'summary'));
    return template;
  elsif op in ('attendance','feedback','support_open','support_resolve','withdraw') then
    if op='support_resolve' then
      select e.* into selected_enrollment from public.support_cases c join public.enrollments e on e.id=c.enrollment_id where c.id=ref;
      if not found or not (private.platform_access() or private.has_organization_role(selected_enrollment.organization_id,'school_admin')) then raise exception 'Support access required'; end if;
      update public.support_cases set status='resolved',answer=left(text_value,2000) where id=ref;
      return ref;
    end if;
    select * into selected_enrollment from public.enrollments where id=ref;
    if not found then raise exception 'Choose an enrollment'; end if;
    if op in ('support_open','withdraw') then
      if not private.manages_learner(selected_enrollment.learner_id) then raise exception 'Guardian access required'; end if;
      if op='withdraw' then
        perform 1 from public.batches where id=selected_enrollment.batch_id for update;
        update public.enrollments set status='withdrawn' where id=ref;
      else insert into public.support_cases(enrollment_id,created_by,message) values(ref,actor_id,text_value);
      end if;
    else
      if not private.is_batch_staff(selected_enrollment.batch_id) then raise exception 'Batch access required'; end if;
      if op='attendance' then
        insert into public.attendance(session_id,enrollment_id,batch_id,status,marked_by)
          values((data->>'session_id')::uuid,ref,selected_enrollment.batch_id,data->>'status',actor_id)
          on conflict(session_id,enrollment_id) do update set status=excluded.status,marked_by=excluded.marked_by,updated_at=now();
      else insert into public.enrollment_feedback(enrollment_id,author_id,message) values(ref,actor_id,text_value);
      end if;
    end if;
    return ref;
  end if;
  if not private.has_organization_role(school,'school_admin') then raise exception 'School administrator required' using errcode='42501'; end if;
  select timezone,status into zone,org_status from public.organizations where id=school;
  if org_status not in ('draft','active') then raise exception 'This school is unavailable'; end if;
  if op='course' then
    if edition is not null and not exists(select 1 from public.course_template_versions v join public.course_templates t on t.id=v.template_id
      where v.id=edition and t.archived_at is null) then raise exception 'Choose a published template'; end if;
    insert into public.courses(organization_id,title,summary,level,price_minor,audience,template_version_id)
      values(school,btrim(data->>'title'),coalesce(nullif(btrim(data->>'summary'),''),
        (select summary from public.course_template_versions where id=edition)),btrim(data->>'level'),
        (data->>'price_minor')::int,data->>'audience',edition) returning id into ref;
  elsif op='course_update' then
    select * into selected_course from public.courses where id=ref and organization_id=school for update;
    if not found then raise exception 'Choose your school course'; end if;
    if coalesce(data->>'status','') not in ('draft','published','archived') then raise exception 'Choose a course status'; end if;
    if data->>'status'='published' and not private.organization_can_publish(school) then raise exception 'An approved school and an active annual term are required'; end if;
    update public.courses set status=data->>'status',price_minor=coalesce(nullif(data->>'price_minor','')::int,price_minor) where id=ref;
  elsif op='batch' then
    insert into public.batches(organization_id,course_id,label,audience,capacity,opens_at,closes_at)
      values(school,(data->>'course_id')::uuid,btrim(data->>'label'),data->>'audience',(data->>'capacity')::int,
        nullif(data->>'opens_at','')::timestamp at time zone zone,nullif(data->>'closes_at','')::timestamp at time zone zone) returning id into ref;
  elsif op in ('assign','unassign','batch_status','session','session_update') then
    select * into selected_batch from public.batches where id=batch_id_arg and organization_id=school for update;
    if not found then raise exception 'Choose your school batch'; end if;
    ref := batch_id_arg;
    if op='assign' then
      if not exists(select 1 from public.organization_memberships where profile_id=teacher and organization_id=school and role='teacher' and revoked_at is null) then raise exception 'Choose an active school teacher'; end if;
      insert into public.batch_teachers values(school,batch_id_arg,teacher) on conflict do nothing;
    elsif op='unassign' then
      delete from public.batch_teachers where batch_id=batch_id_arg and profile_id=teacher;
    elsif op='batch_status' then
      if coalesce(data->>'status','') not in ('draft','published','closed') then raise exception 'Choose a batch status'; end if;
      select * into selected_course from public.courses where id=selected_batch.course_id;
      if data->>'status'='published' and (not private.organization_can_publish(school) or selected_course.status<>'published'
        or (selected_batch.audience='public' and selected_course.audience<>'public')
        or not exists(select 1 from public.batch_teachers where batch_id=batch_id_arg)
        or not exists(select 1 from public.class_sessions where batch_id=batch_id_arg and status='scheduled' and starts_at>now())) then
        raise exception 'Publish the course and add an eligible audience, teacher and upcoming session first';
      end if;
      update public.batches set status=data->>'status',
        curriculum_snapshot=case when data->>'status'='published' then coalesce(curriculum_snapshot,selected_course.summary) else curriculum_snapshot end
        where id=batch_id_arg;
    elsif op='session' then
      insert into public.class_sessions(organization_id,batch_id,title,starts_at,ends_at)
        values(school,batch_id_arg,btrim(data->>'title'),(data->>'starts_at')::timestamp at time zone zone,
          (data->>'ends_at')::timestamp at time zone zone) returning id into ref;
      if nullif(data->>'meeting_url','') is not null then insert into public.session_join_details values(ref,data->>'meeting_url'); end if;
    else
      ref := (data->>'id')::uuid;
      update public.class_sessions set
        status=case when data->>'status'='cancelled' then 'cancelled' else 'scheduled' end,
        starts_at=coalesce(nullif(data->>'starts_at','')::timestamp at time zone zone,starts_at),
        ends_at=coalesce(nullif(data->>'ends_at','')::timestamp at time zone zone,ends_at),
        change_note=left(nullif(data->>'note',''),500),changed_at=now()
        where id=ref and batch_id=batch_id_arg;
      if not found then raise exception 'Choose a session from this batch'; end if;
      if nullif(data->>'meeting_url','') is not null then
        insert into public.session_join_details values(ref,data->>'meeting_url') on conflict(session_id) do update set meeting_url=excluded.meeting_url;
      end if;
    end if;
  else raise exception 'Unknown class operation';
  end if;
  return ref;
end $$;
create function public.class_command(op text,data jsonb)
returns uuid language sql set search_path='' return private.class_command(op,data);

revoke all on function private.school_eligible(uuid,uuid),private.organization_can_publish(uuid),
  private.is_batch_staff(uuid),private.has_batch_enrollment(uuid),private.has_active_batch_enrollment(uuid),private.listed_batch(uuid),
  private.reads_course(uuid),private.reads_enrollment(uuid),private.catalog_list(uuid),public.catalog_list(uuid),private.batch_roster(uuid),public.batch_roster(uuid),
  private.family_dashboard(),public.family_dashboard(),private.class_command(text,jsonb),public.class_command(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.catalog_list(uuid),public.catalog_list(uuid) to anon,authenticated;
grant execute on function private.is_batch_staff(uuid),private.has_batch_enrollment(uuid),private.has_active_batch_enrollment(uuid),
  private.listed_batch(uuid),private.reads_course(uuid),private.reads_enrollment(uuid),private.batch_roster(uuid),public.batch_roster(uuid),
  private.family_dashboard(),public.family_dashboard(),private.class_command(text,jsonb),public.class_command(text,jsonb),
  private.actor(),private.platform_access() to authenticated;
