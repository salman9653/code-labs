import { TeacherInviteButton } from './teacher-invite-button';

export type TeacherListRow = {
  id: string;
  email: string;
  pending_display_name: string | null;
  pending_phone_number: string | null;
  profile_id: string | null;
  invited_at: string | null;
  invite_accepted_at: string | null;
  profile: { display_name: string; phone_number: string | null } | null;
};

export function TeacherTable({ teachers, canCreateInvites }: { teachers: TeacherListRow[]; canCreateInvites: boolean }) {
  if (!teachers.length) {
    return <p className="rounded-2xl border border-dashed border-border p-6 text-[var(--landing-muted)]">No teachers yet. Add a teacher to get started.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-border">
      <table aria-label="Teacher directory" className="w-full text-left text-sm">
        <thead className="bg-muted">
          <tr>
            <th scope="col" className="px-3 py-3 sm:px-5">Teacher</th>
            <th scope="col" className="hidden px-5 py-3 md:table-cell">Phone number</th>
            <th scope="col" className="px-3 py-3 sm:px-5">Status</th>
            <th scope="col" className="px-3 py-3 text-right sm:px-5">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {teachers.map((teacher) => {
            const label = teacher.profile?.display_name ?? teacher.pending_display_name ?? teacher.email;
            const phone = teacher.profile?.phone_number ?? teacher.pending_phone_number;
            return (
              <tr key={teacher.id}>
                <th scope="row" className="min-w-0 px-3 py-3 font-bold [overflow-wrap:anywhere] sm:px-5">
                  <div>{label}</div>
                  <div className="font-normal text-[var(--landing-muted)]">{teacher.email}</div>
                  {phone && <div className="font-normal text-[var(--landing-muted)] md:hidden">{phone}</div>}
                </th>
                <td className="hidden px-5 py-3 md:table-cell">{phone}</td>
                <td className="px-3 py-3 sm:px-5">
                  {teacher.profile_id ? 'Active' : teacher.invite_accepted_at ? 'Setting up' : teacher.invited_at ? 'Link created' : 'Ready to invite'}
                </td>
                <td className="px-3 py-3 text-right sm:px-5">
                  {!teacher.profile_id && !teacher.invite_accepted_at && (
                    <TeacherInviteButton
                      teacherId={teacher.id}
                      recipient={label}
                      email={teacher.email}
                      hasInvite={Boolean(teacher.invited_at)}
                      enabled={canCreateInvites}
                    />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
