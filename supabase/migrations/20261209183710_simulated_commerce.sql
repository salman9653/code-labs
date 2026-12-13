create table private.pilot_settings (
  singleton boolean primary key default true check(singleton), simulated_checkout boolean not null default false
);
insert into private.pilot_settings default values;
create table public.marketplace_commission_rates (
  id uuid primary key default gen_random_uuid(), organization_id uuid references public.organizations,
  rate_bps int check(rate_bps between 0 and 10000), changed_by uuid references public.profiles,
  effective_at timestamptz not null default now(), check(organization_id is not null or rate_bps is not null)
);
create index commission_history_idx on public.marketplace_commission_rates(organization_id,effective_at desc);
create table public.school_subscription_plans (
  id uuid primary key default gen_random_uuid(), price_minor int not null check(price_minor between 0 and 100000000),
  currency text not null default 'INR' check(currency='INR'), changed_by uuid references public.profiles,
  effective_at timestamptz not null default now()
);
create table public.school_subscription_orders (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations,
  admin_profile_id uuid not null references public.profiles, plan_id uuid not null references public.school_subscription_plans,
  request_id uuid not null, price_minor int not null, currency text not null default 'INR',
  mode text not null default 'simulated' check(mode='simulated'), created_at timestamptz not null default now(),
  unique(organization_id,request_id), unique(organization_id,id)
);
create table public.organization_subscription_periods (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null,
  order_id uuid not null unique, starts_at timestamptz not null, ends_at timestamptz not null,
  check(starts_at<ends_at),
  foreign key(organization_id,order_id) references public.school_subscription_orders(organization_id,id)
);
create index subscription_period_org_idx on public.organization_subscription_periods(organization_id,ends_at);
create table public.course_orders (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null,
  batch_id uuid not null, enrollment_id uuid not null, payer_id uuid not null references public.profiles,
  request_id uuid not null, mode text not null check(mode in ('free','simulated')),
  price_minor int not null check(price_minor>=0), currency text not null default 'INR' check(currency='INR'),
  rate_id uuid references public.marketplace_commission_rates, rate_bps int not null check(rate_bps between 0 and 10000),
  commission_minor int not null check(commission_minor>=0), provider_minor int not null check(provider_minor>=0),
  created_at timestamptz not null default now(), unique(payer_id,request_id),
  check(commission_minor+provider_minor=price_minor),
  check((mode='free' and price_minor=0) or (mode='simulated' and price_minor>0)),
  foreign key(organization_id,batch_id) references public.batches(organization_id,id),
  foreign key(batch_id,enrollment_id) references public.enrollments(batch_id,id)
);
create index course_orders_org_idx on public.course_orders(organization_id,created_at desc);
create index course_orders_enrollment_idx on public.course_orders(enrollment_id);

alter table private.pilot_settings enable row level security;
alter table public.marketplace_commission_rates enable row level security;
alter table public.school_subscription_plans enable row level security;
alter table public.school_subscription_orders enable row level security;
alter table public.organization_subscription_periods enable row level security;
alter table public.course_orders enable row level security;
revoke all on private.pilot_settings,public.marketplace_commission_rates,public.school_subscription_plans,
  public.school_subscription_orders,public.organization_subscription_periods,public.course_orders from public,anon,authenticated,service_role;
grant select on public.school_subscription_orders,public.organization_subscription_periods,public.course_orders to authenticated;
create policy subscription_orders_read on public.school_subscription_orders for select to authenticated
  using (private.has_organization_role(organization_id,'school_admin') or (select private.platform_access()));
create policy subscription_periods_read on public.organization_subscription_periods for select to authenticated
  using (private.has_organization_role(organization_id,'school_admin') or (select private.platform_access()));
create policy course_orders_read on public.course_orders for select to authenticated
  using (payer_id=(select private.actor()) or private.has_organization_role(organization_id,'school_admin') or (select private.platform_access()));

create or replace function private.organization_can_publish(org uuid)
returns boolean language sql stable security definer set search_path=''
return exists(select 1 from public.organizations o where o.id=org and o.status='active' and (
  o.kind='first_party' or exists(select 1 from public.organization_subscription_periods p where p.organization_id=o.id
    and p.starts_at<=now() and p.ends_at>now())
));

create function private.effective_commission(school uuid)
returns public.marketplace_commission_rates language sql stable security definer set search_path=''
as $$ select picked.id,picked.organization_id,picked.rate_bps,picked.changed_by,picked.effective_at
  from (
    (select * from public.marketplace_commission_rates where organization_id=school order by effective_at desc,id limit 1)
    union all
    (select * from public.marketplace_commission_rates where organization_id is null order by effective_at desc,id limit 1)
  ) picked where rate_bps is not null order by (organization_id is not null) desc limit 1 $$;

create function private.billing_summary(school uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare rate public.marketplace_commission_rates%rowtype;
begin
  if not private.platform_access() and not private.has_organization_role(school,'school_admin') then raise exception 'Billing access required' using errcode='42501'; end if;
  rate := private.effective_commission(school);
  return jsonb_build_object('simulated',(select simulated_checkout from private.pilot_settings),
    'rate_bps',coalesce(rate.rate_bps,0),'override',rate.organization_id is not null,
    'plan',(select jsonb_build_object('id',id,'price_minor',price_minor) from public.school_subscription_plans order by effective_at desc,id limit 1),
    'terms',coalesce((select jsonb_agg(to_jsonb(p) order by p.starts_at desc) from public.organization_subscription_periods p where p.organization_id=school),'[]'));
end $$;
create function public.billing_summary(school uuid)
returns jsonb language sql stable set search_path='' return private.billing_summary(school);

create function private.platform_school_rates()
returns jsonb language plpgsql stable security definer set search_path=''
as $$
begin
  if not private.platform_access() then raise exception 'Platform MFA required' using errcode='42501'; end if;
  return coalesce((select jsonb_object_agg(o.id,jsonb_build_object(
    'rate_bps',coalesce(r.rate_bps,0),'override',r.organization_id is not null))
    from public.organizations o left join lateral private.effective_commission(o.id) r on true where o.kind<>'first_party'),'{}');
end $$;
create function public.platform_school_rates()
returns jsonb language sql stable set search_path='' return private.platform_school_rates();

create function private.checkout_quote(batch uuid)
returns jsonb language sql stable security definer set search_path=''
as $$ select jsonb_build_object('id',b.id,'label',b.label,'course',c.title,'summary',c.summary,'school',o.name,
  'price_minor',c.price_minor,'organization_id',o.id,'simulated',(select simulated_checkout from private.pilot_settings),
  'available',greatest(0,b.capacity-(select count(*) from public.enrollments e where e.batch_id=b.id and e.status='active')))
  from public.batches b join public.courses c on c.id=b.course_id join public.organizations o on o.id=b.organization_id
  where b.id=batch and private.listed_batch(batch) $$;
create function public.checkout_quote(batch uuid)
returns jsonb language sql stable set search_path='' return private.checkout_quote(batch);

create function private.billing_command(op text,data jsonb)
returns uuid language plpgsql security definer set search_path=''
as $$
declare
  account uuid := private.actor();
  school uuid := nullif(data->>'organization_id','')::uuid;
  ref uuid := nullif(data->>'id','')::uuid;
  request_key uuid := nullif(data->>'request_id','')::uuid;
  learner uuid := nullif(data->>'learner_id','')::uuid;
  selected_batch public.batches%rowtype;
  selected_course public.courses%rowtype;
  seat public.enrollments%rowtype;
  prior public.course_orders%rowtype;
  plan public.school_subscription_plans%rowtype;
  rate public.marketplace_commission_rates%rowtype;
  expected int := nullif(data->>'expected_minor','')::int;
  price int := nullif(data->>'price_minor','')::int;
  percentage int := nullif(data->>'rate_bps','')::int;
  commission int;
  start_date timestamptz;
  can_simulate boolean := (select simulated_checkout from private.pilot_settings);
begin
  if account is null then raise exception 'Sign in required' using errcode='42501'; end if;
  if op in ('plan','rate') then
    if not private.platform_access() then raise exception 'Platform MFA required' using errcode='42501'; end if;
    if op='plan' then
      insert into public.school_subscription_plans(price_minor,changed_by,effective_at) values(price,account,clock_timestamp()) returning id into ref;
    else
      if school is not null and not exists(select 1 from public.organizations where id=school and kind<>'first_party') then raise exception 'Choose a provider school'; end if;
      insert into public.marketplace_commission_rates(organization_id,rate_bps,changed_by,effective_at)
        values(school,percentage,account,clock_timestamp()) returning id into ref;
    end if;
    insert into private.audit_events(action,actor_database_role,subject_profile_id,reason,organization_id,actor_profile_id)
      values('pricing.'||op,current_user,account,case when op='plan' then price::text else coalesce(percentage::text,'inherit default') end,school,account);
    return ref;
  elsif op='subscribe' then
    if not can_simulate then raise exception 'Test checkout is disabled in this environment'; end if;
    if not private.has_organization_role(school,'school_admin') then raise exception 'School administrator required' using errcode='42501'; end if;
    perform 1 from public.organizations where id=school and status='active' and kind='school' for update;
    if not found then raise exception 'An approved school is required'; end if;
    select id into ref from public.school_subscription_orders where organization_id=school and request_id=request_key;
    if found then return ref; end if;
    select * into plan from public.school_subscription_plans order by effective_at desc,id limit 1;
    if not found or plan.price_minor is distinct from expected or plan.id::text is distinct from data->>'plan_id' then raise exception 'The plan price changed. Review the latest checkout'; end if;
    select greatest(now(),coalesce(max(ends_at),now())) into start_date from public.organization_subscription_periods where organization_id=school;
    if start_date>now()+interval '1 year' then raise exception 'A future renewal is already booked'; end if;
    insert into public.school_subscription_orders(organization_id,admin_profile_id,plan_id,request_id,price_minor)
      values(school,account,plan.id,request_key,plan.price_minor) returning id into ref;
    insert into public.organization_subscription_periods(organization_id,order_id,starts_at,ends_at)
      values(school,ref,start_date,start_date+interval '1 year');
    return ref;
  elsif op='book' then
    if not private.manages_learner(learner) then raise exception 'Select a learner you manage' using errcode='42501'; end if;
    select * into selected_batch from public.batches where id=ref for update;
    if not found then raise exception 'This batch is unavailable'; end if;
    select * into prior from public.course_orders where payer_id=account and request_id=request_key;
    if found then
      if prior.batch_id<>ref or not exists(select 1 from public.enrollments where id=prior.enrollment_id and learner_id=learner) then
        raise exception 'That checkout is already linked to another booking';
      end if;
      return prior.id;
    end if;
    select * into seat from public.enrollments where batch_id=ref and learner_id=learner and status='active';
    if found then
      if seat.booked_by=account then
        select id into ref from public.course_orders where enrollment_id=seat.id and payer_id=account order by created_at desc,id limit 1;
        if found then return ref; end if;
      end if;
      raise exception 'This learner is already enrolled';
    end if;
    select * into selected_course from public.courses where id=selected_batch.course_id;
    if not private.listed_batch(ref) or not exists(select 1 from public.class_sessions where batch_id=ref and status='scheduled' and starts_at>now())
      or selected_batch.opens_at>now() or selected_batch.closes_at<=now() then raise exception 'This batch is not accepting enrollments'; end if;
    if (selected_batch.audience<>'public' or selected_course.audience<>'public') and not private.school_eligible(selected_batch.organization_id,learner) then
      raise exception 'The selected learner needs an active link to this school';
    end if;
    if selected_course.price_minor is distinct from expected then raise exception 'The price changed. Review the new price'; end if;
    if selected_course.price_minor>0 and not can_simulate then raise exception 'Test checkout is disabled in this environment'; end if;
    if (select count(*) from public.enrollments where batch_id=ref and status='active')>=selected_batch.capacity then raise exception 'This batch is full'; end if;
    rate := private.effective_commission(selected_batch.organization_id);
    if exists(select 1 from public.organizations where id=selected_batch.organization_id and kind='first_party') then rate := null; end if;
    commission := round(selected_course.price_minor::numeric*coalesce(rate.rate_bps,0)/10000)::int;
    insert into public.enrollments(organization_id,batch_id,learner_id,booked_by)
      values(selected_batch.organization_id,ref,learner,account)
      on conflict(batch_id,learner_id) do update set status='active',booked_by=excluded.booked_by,booked_at=now() returning * into seat;
    insert into public.course_orders(organization_id,batch_id,enrollment_id,payer_id,request_id,mode,price_minor,rate_id,rate_bps,
      commission_minor,provider_minor)
      values(selected_batch.organization_id,ref,seat.id,account,request_key,
        case when selected_course.price_minor=0 then 'free' else 'simulated' end,selected_course.price_minor,rate.id,coalesce(rate.rate_bps,0),
        commission,selected_course.price_minor-commission) returning id into ref;
    return ref;
  end if;
  raise exception 'Unknown billing action';
end $$;
create function public.billing_command(op text,data jsonb)
returns uuid language sql set search_path='' return private.billing_command(op,data);

revoke all on function private.effective_commission(uuid),private.billing_summary(uuid),public.billing_summary(uuid),
  private.checkout_quote(uuid),public.checkout_quote(uuid),private.billing_command(text,jsonb),public.billing_command(text,jsonb)
  from public,anon,authenticated,service_role;
grant execute on function private.billing_summary(uuid),public.billing_summary(uuid),private.checkout_quote(uuid),public.checkout_quote(uuid),
  private.billing_command(text,jsonb),public.billing_command(text,jsonb) to authenticated;
revoke all on function private.platform_school_rates(),public.platform_school_rates() from public,anon,authenticated,service_role;
grant execute on function private.platform_school_rates(),public.platform_school_rates() to authenticated;
