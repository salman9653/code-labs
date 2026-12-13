import { notFound } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Choice, CommandForm, Notices, Section, TextField, timeText, type Messages } from '@/features/workspaces/forms';
import { getWorkspace, readData, type Batch, type Session } from '@/features/workspaces/server';

export const instant = false;
type Row = { id: string; name: string; status: string };
type Attendance = { session_id: string; enrollment_id: string; status: string };

export default async function BatchTeaching({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Messages> }) {
  const [{ id }, work, messages] = await Promise.all([params, getWorkspace(), searchParams]);
  if (!/^[a-f0-9-]{36}$/i.test(id)) notFound();
  const { data, error } = await work.client.rpc('batch_roster', { batch: id });
  if (error) notFound();
  const roster = (data ?? []) as Row[];
  const [batch, sessions, attendance, join] = await Promise.all([
    readData<Batch | null>(work.client.from('batches').select('*').eq('id', id).maybeSingle(), null),
    readData<Session[]>(work.client.from('class_sessions').select('*').eq('batch_id', id).order('starts_at'), []),
    readData<Attendance[]>(work.client.from('attendance').select('session_id,enrollment_id,status').eq('batch_id', id), []),
    readData<{ session_id: string; meeting_url: string }[]>(work.client.from('session_join_details')
      .select('session_id,meeting_url,class_sessions!inner(batch_id)').eq('class_sessions.batch_id', id), []),
  ]);
  if (!batch) notFound();
  const path = '/dashboard/teaching/' + id;
  return <div className="grid gap-5">
    <h1 className="font-heading text-4xl">{batch.label}</h1>
    <Notices {...messages} />
    {batch.curriculum_snapshot && <Section title="Curriculum"><p className="whitespace-pre-wrap break-words">{batch.curriculum_snapshot}</p></Section>}
    <Section title="Class schedule">{sessions.length ? sessions.map(session => {
      const url = join.find(item => item.session_id === session.id)?.meeting_url;
      return <div key={session.id} className="grid gap-3 rounded-xl border border-border p-4">
        <h3 className="font-bold">{session.title} · {timeText(session.starts_at)} · {session.status}</h3>
        {url && <Button variant="outline" className="justify-self-start" asChild><a href={url} target="_blank" rel="noreferrer">Join class</a></Button>}
        {session.status === 'scheduled' && <details><summary className="cursor-pointer font-bold">Attendance</summary>
          {roster.filter(learner => learner.status === 'active').map(learner => <div key={learner.id} className="mt-3">
            <CommandForm inline domain="class" op="attendance" to={path} values={{ id: learner.id, session_id: session.id }} submit="Save attendance">
              <Choice label={learner.name} name="status" defaultValue={attendance.find(a => a.enrollment_id === learner.id && a.session_id === session.id)?.status || 'present'}>
                <option value="present">Present</option><option value="absent">Absent</option><option value="excused">Excused</option>
              </Choice>
            </CommandForm>
          </div>)}
        </details>}
      </div>;
    }) : <p>No sessions have been added.</p>}</Section>
    <Section title="Learner roster">{roster.length ? roster.map(learner => <details key={learner.id} className="rounded-xl border border-border p-3">
      <summary className="cursor-pointer">{learner.name} · {learner.status}</summary>
      <div className="mt-3"><CommandForm domain="class" op="feedback" to={path} values={{ id: learner.id }} submit="Share feedback">
        <TextField label="Feedback for this learner and their guardian" name="message" required maxLength={2000} />
      </CommandForm></div>
    </details>) : <p>No learners have enrolled.</p>}</Section>
  </div>;
}
