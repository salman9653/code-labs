import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyMigrations, asAccount, fixtureId, makeTestDatabase } from './supabase-fixture.mjs';

const operator = fixtureId(301);
const greenOwner = fixtureId(302);
const oakOwner = fixtureId(303);
const guardian = fixtureId(304);
const outsider = fixtureId(305);
const teacher = fixtureId(306);
const child = fixtureId(307);
const codeLabsTeacher = fixtureId(308);
const platformSession = fixtureId(311);
const guardianSession = fixtureId(314);
const teacherSession = fixtureId(316);
const childSession = fixtureId(317);
const codeLabsTeacherSession = fixtureId(318);
const codeProof = 'a'.repeat(64);
const testPrice = 100_000;
const now = Date.now();
const start = new Date(now + 2 * 86_400_000).toISOString().slice(0, 16);
const end = new Date(now + 2 * 86_400_000 + 3600_000).toISOString().slice(0, 16);

test('two-school pilot from signup through simulated checkout and protected class access', async t => {
  const db = await makeTestDatabase();
  t.after(() => db.close());
  await applyMigrations(db, '', 'z');
  await db.query('insert into auth.users select unnest($1::uuid[]),now()',
    [[operator,greenOwner,oakOwner,guardian,outsider,teacher,child,codeLabsTeacher]]);
  await db.query(`insert into auth.sessions(id,user_id,created_at) values
    ($1,$2,now()),($3,$4,now()),($5,$6,now()),($7,$8,now()),($9,$10,now())`,
  [platformSession,operator,guardianSession,guardian,teacherSession,teacher,childSession,child,codeLabsTeacherSession,codeLabsTeacher]);
  await db.query(`insert into public.profiles(id,display_name,role,phone_number)
    select unnest($1::uuid[]),'Synthetic guardian','parent','+919876543210'`, [[operator,guardian,outsider]]);
  await db.query("insert into auth.mfa_factors values($1,'verified')",[operator]);
  await db.query("select private.bootstrap_platform_admin($1,'Synthetic pilot admin')",[operator]);

  const query = async (sql, params) => (await db.query(sql,params)).rows;
  const call = async (name, op, data) => (await query(`select public.${name}_command($1,$2) as value`,
    [op,JSON.stringify(data)]))[0].value;
  const asPlatform = fn => asAccount(db,operator,fn,{sessionId:platformSession,aal:'aal2'});
  const owner = (op,data) => asAccount(db,greenOwner,() => call('school',op,data));
  const classOp = (op,data) => asAccount(db,greenOwner,() => call('class',op,data));
  const serviceMail = async (op, account, session, intent, target, address, proof=codeProof) => {
    await db.exec('set role service_role');
    try {
      return (await query('select public.mailbox_command($1,$2,$3,$4,$5,$6,$7) as ok',
        [op,account,session,intent,target,address,proof]))[0].ok;
    } finally { await db.exec('reset role'); }
  };
  const get = async (sql, args) => (await query(sql,args))[0]?.value;
  let school, oak, review, learner, sibling, template, course, batch, closedBatch, session, firstOrder, plan, rateOrder;

  await t.test('self-service draft, scoped ownership, and independent platform review', async () => {
    school = await owner('create',{slug:'greenfield',name:'Greenfield',display_name:'Founder'});
    assert.equal(await owner('create',{slug:'greenfield',name:'Greenfield',display_name:'Founder'}),school);
    oak = await asAccount(db,oakOwner,() => call('school','create',{slug:'oak-school',name:'Oak',display_name:'Second founder'}));
    assert.notEqual(oak,school);
    assert.equal(await get("select public.school_brand('greenfield') as value"),null);
    await owner('submit_review',{organization_id:school,evidence:'Synthetic school website evidence'});
    review = (await query('select id from public.organization_verifications where organization_id=$1',[school]))[0].id;
    await assert.rejects(owner('review',{id:review,decision:'approved'}),{code:'42501'});
    await asPlatform(() => call('school','review',{id:review,decision:'approved'}));
    assert.equal((await get("select public.school_brand('greenfield') as value")).name,'Greenfield');
    await asAccount(db,oakOwner,async () => {
      await assert.rejects(query('select public.school_overview($1)',[school]),{code:'42501'});
    });
  });

  await t.test('annual simulated checkout, platform price and per-school commission', async () => {
    plan = await asPlatform(() => call('billing','plan',{price_minor:50000}));
    await asPlatform(() => call('billing','rate',{rate_bps:1000}));
    await asPlatform(() => call('billing','rate',{organization_id:school,rate_bps:700}));
    const rates = await asPlatform(() => get('select public.platform_school_rates() as value'));
    assert.deepEqual(rates[school],{rate_bps:700,override:true});
    assert.deepEqual(rates[oak],{rate_bps:1000,override:false});
    const buy = () => asAccount(db,greenOwner,() => call('billing','subscribe',{
      organization_id:school, plan_id:plan, request_id:fixtureId(320),expected_minor:50000,
    }));
    await assert.rejects(buy(),/disabled/);
    await db.exec('update private.pilot_settings set simulated_checkout=true');
    assert.equal(await buy(),await buy());
    assert.equal((await query('select order_id from public.organization_subscription_periods')).length,1);
  });

  await t.test('Code Labs uses the same verified staff invitation as a school', async () => {
    const codeLabs = await get("select id as value from public.organizations where kind='first_party'");
    await db.query(`insert into public.organization_memberships(organization_id,profile_id,role)
      values ($1,$2,'school_admin')`, [codeLabs,operator]);
    const email = 'code-labs-teacher@example.test';
    const invite = await asPlatform(() => call('school','invite_staff',{organization_id:codeLabs,role:'teacher',email}));
    assert.equal(await serviceMail('issue',codeLabsTeacher,codeLabsTeacherSession,'invite',invite,email),true);
    assert.equal(await serviceMail('verify',codeLabsTeacher,codeLabsTeacherSession,'invite',invite,email),true);
    await asAccount(db,codeLabsTeacher,async () => {
      assert.equal(await get("select public.accept_workspace_link('invite',$1,null,null,'Synthetic teacher') as value",[invite]),codeLabs);
      assert.deepEqual(await query('select organization_id, role from public.organization_memberships'),
        [{ organization_id:codeLabs, role:'teacher' }]);
    },{sessionId:codeLabsTeacherSession});
  });

  await t.test('staff invitation and roster link require proof of mailbox control', async () => {
    const staffInvite = await owner('invite_staff',{organization_id:school,role:'teacher',email:'teacher@example.test'});
    const activate = () => asAccount(db,teacher,() => get("select public.accept_workspace_link('invite',$1,null,null,'Synthetic teacher') as value",[staffInvite]),{sessionId:teacherSession});
    await assert.rejects(activate(),/Verify the email/);
    assert.equal(await serviceMail('issue',teacher,teacherSession,'invite',staffInvite,'teacher@example.test'),true);
    assert.equal(await serviceMail('verify',teacher,teacherSession,'invite',staffInvite,'teacher@example.test'),true);
    assert.equal(await activate(),school);
    await assert.rejects(activate(),/already used/);

    await owner('roster_import',{organization_id:school,items:[{ref:'G1',name:'Demo learner',grade:'Class 4',email:'parent@example.test'}]});
    const getClaims = () => asAccount(db,guardian,() => get('select public.claim_school($1) as value',[school]),{sessionId:guardianSession});
    assert.deepEqual(await getClaims(),[]);
    assert.equal(await serviceMail('issue',guardian,guardianSession,'school',school,'parent@example.test'),true);
    assert.equal(await serviceMail('verify',guardian,guardianSession,'school',school,'parent@example.test','b'.repeat(64)),false);
    assert.equal(await serviceMail('verify',guardian,guardianSession,'school',school,'parent@example.test'),true);
    const matched = await getClaims();
    assert.equal(matched.length,1);
    learner = await asAccount(db,guardian,() => get("select public.accept_workspace_link('school',$1,$2,null,'') as value",[school,matched[0].id]),{sessionId:guardianSession});
    sibling = await asAccount(db,guardian,() => call('school','add_learner',{name:'Sibling',grade:'Class 5'}));
  });

  await t.test('public and school-only batches, last seat, checkout retries and price snapshots', async () => {
    template = await asPlatform(() => call('class','template',{title:'Starter course',summary:'Curriculum summary'}));
    const version = (await query('select id from public.course_template_versions where template_id=$1',[template]))[0].id;
    course = await classOp('course',{organization_id:school,title:'Coding starters',summary:'',level:'Beginner',price_minor:testPrice,audience:'public',template_version_id:version});
    await classOp('course_update',{organization_id:school,id:course,status:'published'});
    const makeBatch = async (label,audience) => {
      const id = await classOp('batch',{organization_id:school,course_id:course,label,audience,capacity:1});
      await classOp('assign',{organization_id:school,batch_id:id,teacher_id:teacher});
      session = await classOp('session',{organization_id:school,batch_id:id,title:'First session',starts_at:start,ends_at:end,meeting_url:'https://example.test/private'});
      await classOp('batch_status',{organization_id:school,batch_id:id,status:'published'});
      return id;
    };
    batch = await makeBatch('Public Saturday','public');
    closedBatch = await makeBatch('School Tuesday','school');
    assert.equal((await get('select public.catalog_list() as value')).length,1);
    const book = (account,id,learner_id,req) => asAccount(db,account,() => call('billing','book',{
      id,learner_id,request_id:fixtureId(req),expected_minor:testPrice,
    }));
    await assert.rejects(book(guardian,closedBatch,sibling,321),/active link/);
    await asAccount(db,outsider,async () => {
      assert.deepEqual(await query('select title from public.class_sessions'),[]);
      assert.deepEqual(await query('select meeting_url from public.session_join_details'),[]);
    });
    firstOrder = await book(guardian,batch,learner,322);
    assert.equal(await book(guardian,batch,learner,322),firstOrder);
    await assert.rejects(book(guardian,batch,sibling,323),/full/);
    await asPlatform(() => call('billing','rate',{organization_id:school,rate_bps:null}));
    rateOrder = await book(guardian,closedBatch,learner,324);
    const totals=await query('select rate_bps,commission_minor,provider_minor from public.course_orders order by created_at');
    assert.deepEqual(totals,[{rate_bps:700,commission_minor:7000,provider_minor:93000},
      {rate_bps:1000,commission_minor:10000,provider_minor:90000}]);
  });

  await t.test('guardian-issued student login, teacher visibility and cancelled schedule', async () => {
    const invite = await asAccount(db,guardian,() => call('school','invite_student',{learner_id:learner,email:'child@example.test'}));
    await serviceMail('issue',child,childSession,'invite',invite,'child@example.test');
    await serviceMail('verify',child,childSession,'invite',invite,'child@example.test');
    await asAccount(db,child,() => get("select public.accept_workspace_link('invite',$1,null,null,'Synthetic student') as value",[invite]),{sessionId:childSession});
    await asAccount(db,teacher,async () => {
      assert.equal((await get('select public.batch_roster($1) as value',[closedBatch])).length,1);
      assert.equal((await query('select id from public.course_orders')).length,0);
    });
    await classOp('session_update',{organization_id:school,batch_id:closedBatch,id:session,status:'cancelled',note:'Next week'});
    await asAccount(db,child,async () => {
      const family = await get('select public.family_dashboard() as value');
      const updated = family.enrollments.find(e => e.batch_id === closedBatch).sessions[0];
      assert.equal(updated.status,'cancelled');
      assert.equal(updated.meeting_url,null);
      assert.equal(updated.change_note,'Next week');
      assert.equal((await query('select id from public.students')).length,1);
    });
    await db.query("update public.organization_subscription_periods set starts_at=now()-interval '2 years', ends_at=now()-interval '1 year' where organization_id=$1",[school]);
    assert.deepEqual(await get('select public.catalog_list() as value'),[]);
    assert.equal(await asAccount(db,guardian,async () => (await get('select public.family_dashboard() as value')).enrollments.length),2);
    assert.ok(firstOrder && rateOrder);
  });
});
