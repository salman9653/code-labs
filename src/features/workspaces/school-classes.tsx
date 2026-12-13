import Link from 'next/link';
import { Choice, CommandForm, Field, Section, Status, TextField, priceText, timeText } from './forms';
import type { Batch, Course, Organization, Session } from './server';

export type Template = { id: string; title: string; archived_at?: string };
export type TemplateVersion = { id: string; template_id: string; version: number };
export type StaffOption = { profile_id: string; display_name: string };

function Audience() {
  return <Choice label="Audience" name="audience"><option value="school">School only</option><option value="public">Public</option></Choice>;
}

export function CourseManager({ school, path, courses, templates, versions }: {
  school: Organization; path: string; courses: Course[]; templates: Template[]; versions: TemplateVersion[];
}) {
  return <Section title="Courses and templates" id="courses">
    <CommandForm domain="class" op="course" to={path} values={{ organization_id: school.id }} submit="Create course draft">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Course name" name="title" required maxLength={160} />
        <Field label="Level or age range" name="level" required maxLength={80} />
        <Field label="Price (₹, 0 for free)" name="price" type="number" min="0" max="1000000" step="0.01" required />
        <Audience />
      </div>
      <Choice label="Code Labs template" name="template_version_id"><option value="">Write my own course</option>
        {versions.map(version => <option key={version.id} value={version.id}>{templates.find(template => template.id === version.template_id)?.title} · v{version.version}</option>)}
      </Choice>
      <TextField label="Course summary (optional when using a template)" name="summary" maxLength={3000} />
    </CommandForm>
    {courses.map(course => <div key={course.id} className="space-y-3 border-t border-border pt-4">
      <div className="flex flex-wrap items-center gap-2"><strong>{course.title}</strong><Status>{course.status}</Status><span>{priceText(course.price_minor)}</span></div>
      <CommandForm inline domain="class" op="course_update" to={path} values={{ organization_id: school.id, id: course.id }} submit="Update course">
        <Field label="Price (₹)" name="price" type="number" min="0" max="1000000" step="0.01" defaultValue={course.price_minor / 100} />
        <Choice label="Status" name="status" defaultValue={course.status}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></Choice>
      </CommandForm>
    </div>)}
  </Section>;
}

const batchStatuses = <><option value="draft">Draft</option><option value="published">Published</option><option value="closed">Closed</option></>;

export function BatchManager({ school, path, courses, batches, sessions, teachers, assignments }: {
  school: Organization; path: string; courses: Course[]; batches: Batch[]; sessions: Session[];
  teachers: StaffOption[]; assignments: { batch_id: string; profile_id: string }[];
}) {
  return <Section title="Batches and sessions" id="batches">
    {courses.length ? <CommandForm domain="class" op="batch" to={path} values={{ organization_id: school.id }} submit="Create batch draft">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Batch name" name="label" required maxLength={100} />
        <Choice label="Course" name="course_id">{courses.map(course => <option key={course.id} value={course.id}>{course.title}</option>)}</Choice>
        <Audience /><Field label="Seat limit" name="capacity" required type="number" min="1" max="500" defaultValue={12} />
        <DateField label="Enrollment opens" zone={school.timezone} name="opens_at" />
        <DateField label="Enrollment closes" zone={school.timezone} name="closes_at" />
      </div>
    </CommandForm> : <p>Create a course before adding a batch.</p>}
    {batches.map(batch => {
      const values = { organization_id: school.id, batch_id: batch.id };
      return <details key={batch.id} className="rounded-xl border border-border p-4">
        <summary className="cursor-pointer font-bold">{batch.label} · {batch.status} · {batch.capacity} seats</summary>
        <div className="mt-4 grid gap-4">
          <Link href={'/dashboard/teaching/' + batch.id} className="underline underline-offset-4">Open batch roster and attendance</Link>
          <CommandForm inline domain="class" op="batch_status" to={path} values={values} submit="Update batch status">
            <Choice label="Status" name="status" defaultValue={batch.status}>{batchStatuses}</Choice>
          </CommandForm>
          {teachers.length > 0 && <CommandForm inline domain="class" op="assign" to={path} values={values} submit="Assign teacher">
            <Choice label="Teacher" name="teacher_id">{teachers.map(teacher => <option key={teacher.profile_id} value={teacher.profile_id}>{teacher.display_name}</option>)}</Choice>
          </CommandForm>}
          {assignments.filter(a => a.batch_id === batch.id).map(a => <div className="flex flex-wrap items-center gap-2" key={a.profile_id}>
            <span>{teachers.find(item => item.profile_id === a.profile_id)?.display_name ?? 'Previous staff member'}</span>
            <CommandForm inline domain="class" op="unassign" to={path} values={{ ...values, teacher_id: a.profile_id }} submit="Unassign" />
          </div>)}
          <CommandForm domain="class" op="session" to={path} values={values} submit="Add session">
            <Field label="Session title" name="title" required maxLength={160} />
            <div className="grid gap-2 sm:grid-cols-2">
              <DateField label="Starts" zone={school.timezone} name="starts_at" required />
              <DateField label="Ends" zone={school.timezone} name="ends_at" required />
            </div>
            <Field label="Private meeting URL" name="meeting_url" type="url" />
          </CommandForm>
          {sessions.filter(s => s.batch_id === batch.id).map(session => <details key={session.id} className="rounded-lg border border-border p-3">
            <summary className="cursor-pointer">{session.title} · {timeText(session.starts_at, school.timezone)} · {session.status}</summary>
            <div className="mt-3"><CommandForm domain="class" op="session_update" to={path} values={{ ...values, id: session.id }} submit="Save session change">
              <Choice label="Status" name="status" defaultValue={session.status}><option value="scheduled">Scheduled</option><option value="cancelled">Cancelled</option></Choice>
              <DateField label="New start" zone={school.timezone} name="starts_at" />
              <DateField label="New end" zone={school.timezone} name="ends_at" />
              <Field label="New private meeting URL" name="meeting_url" type="url" />
              <Field label="Message to families" name="note" maxLength={500} />
            </CommandForm></div>
          </details>)}
        </div>
      </details>;
    })}
  </Section>;
}

function DateField({ label, zone, name, required }: { label: string; zone: string; name: string; required?: boolean }) {
  return <Field label={label + ' (' + zone + ')'} name={name} type="datetime-local" required={required} />;
}
