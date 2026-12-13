import Link from 'next/link';
import { CommandForm, Choice, Field, Section, Status, TextField, priceText, timeText } from './forms';
import { appLink, type Organization } from './server';
import { Share } from './share';
import { RosterImport } from './roster-import';

export type SchoolPeople = {
  roster: { id: string; school_ref: string; name: string; grade: string; active: boolean; emails: string[] }[];
  staff: { id: string; profile_id: string; name: string; role: string; revoked_at?: string }[];
  invites: { id: string; role: string; email: string; revoked_at?: string; expires_at: string; accepted_by?: string }[];
};
type Review = { status: string; feedback?: string };

export function SchoolLaunch({ school, path, review, annualPriceMinor }: {
  school: Organization; path: string; review?: Review; annualPriceMinor?: number | null;
}) {
  return <Section title="School profile and launch">
    <Status>{school.status}</Status>
    {review && <p>Review {review.status.replaceAll('_', ' ')}{review.feedback ? ' · ' + review.feedback : ''}</p>}
    {school.kind === 'school' && annualPriceMinor !== undefined && (
      <div className="grid gap-1 rounded-xl bg-muted p-4">
        <h3 className="font-bold">Annual school subscription</h3>
        <p>{annualPriceMinor === null ? 'Code Labs has not set the annual price yet.' : `${priceText(annualPriceMinor)} per year`}</p>
        {school.status === 'active' ? <Link className="justify-self-start underline underline-offset-4" href={path + '/billing'}>View subscription</Link>
          : <p>Subscribe after Code Labs approves your school.</p>}
      </div>
    )}
    {school.kind === 'school' && school.status === 'active' && <>
      <a className="block underline underline-offset-4" href={appLink('/join/' + school.slug)}>Preview family signup page</a>
      <Share url={appLink('/join/' + school.slug)} label="Share school signup link" />
    </>}
    {['draft', 'active'].includes(school.status) && <CommandForm domain="school" op="branding" to={path} submit="Save school profile"
      values={{ organization_id: school.id }}>
      <Field label="School name" name="name" defaultValue={school.name} required maxLength={160} />
      <Field label="Logo URL (HTTPS)" name="logo_url" type="url" defaultValue={school.logo_url ?? ''} />
      <TextField label="About the school" name="description" defaultValue={school.description ?? ''} maxLength={1200} />
    </CommandForm>}
    {school.status === 'draft' && review?.status !== 'pending' && <CommandForm domain="school" op="submit_review" to={path}
      values={{ organization_id: school.id }} submit="Submit for Code Labs review">
      <TextField label="School website and how to verify your role" name="evidence" minLength={10} maxLength={2000} required />
    </CommandForm>}
  </Section>;
}

export function SchoolStaff({ school, path, people }: { school: Organization; path: string; people: SchoolPeople }) {
  const values = { organization_id: school.id };
  return <Section title="Teachers and staff" id="staff">
    <CommandForm domain="school" op="invite_staff" to={path} values={values} submit="Create staff invitation">
      <Field label="Staff email" name="email" type="email" required />
      <Choice label="Role" name="role"><option value="teacher">Teacher</option><option value="school_admin">School admin</option></Choice>
    </CommandForm>
    <ul className="space-y-3">{people.staff.map(member => <li key={member.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
      <span>{member.name} · {member.role.replaceAll('_', ' ')} {member.revoked_at && '(revoked)'}</span>
      {!member.revoked_at && <CommandForm inline domain="school" op="revoke_staff" to={path} values={{ ...values, id: member.id }} submit="Revoke access" />}
    </li>)}</ul>
    <ul className="space-y-3">{people.invites.map(invite => {
      const open = !invite.revoked_at && !invite.accepted_by && new Date(invite.expires_at) > new Date();
      return <li key={invite.id} className="grid gap-2 border-t border-border pt-3">
        <p className="break-all">{invite.email} · {invite.role.replaceAll('_', ' ')} · {open ? 'expires ' + timeText(invite.expires_at) : invite.accepted_by ? 'Accepted' : invite.revoked_at ? 'Revoked' : 'Expired'}</p>
        <div className="flex flex-wrap gap-2">
          {open && <><Share url={appLink('/invite/' + invite.id)} label="Share staff invite" email={invite.email} />
            <CommandForm inline domain="school" op="revoke_invite" to={path} values={{ ...values, id: invite.id }} submit="Revoke invite" /></>}
          {!invite.accepted_by && <CommandForm inline domain="school" op="invite_staff" to={path}
            values={{ ...values, email: invite.email, role: invite.role }} submit="Create replacement" />}
        </div>
      </li>;
    })}</ul>
  </Section>;
}

export function SchoolRoster({ school, path, people }: { school: Organization; path: string; people: SchoolPeople }) {
  return <Section title="Learner roster" id="roster">
    {school.status === 'active' ? <>
      <CommandForm domain="school" op="roster_import" to={path} values={{ organization_id: school.id }} submit="Add or update roster learner">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="School learner reference" name="ref" required maxLength={100} />
          <Field label="Learner name" name="name" required maxLength={100} />
          <Field label="Grade" name="grade" required maxLength={80} />
          <Field label="Guardian email" name="email" type="email" required />
        </div>
      </CommandForm>
      <RosterImport school={school.id} path={path} />
    </> : <p>Roster import opens after Code Labs approves your school.</p>}
    <ul className="space-y-3">{people.roster.map(learner => <li key={learner.id} className="grid gap-2 border-t border-border pt-3">
      <p>{learner.name} · {learner.grade} · {learner.school_ref} {!learner.active && '(disabled)'}</p>
      <p className="break-all text-sm text-muted-foreground">{learner.emails?.join(', ')}</p>
      {learner.active && school.status === 'active' && <CommandForm inline domain="school" op="disable_roster" to={path}
        values={{ organization_id: school.id, id: learner.id }} submit="Disable roster entry" />}
    </li>)}</ul>
  </Section>;
}
