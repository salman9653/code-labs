-- Existing teacher records and their session policies still protect active memberships.
-- New staff invitations are issued through school_command and accept_workspace_link.
revoke insert on public.teachers from public, anon, authenticated, service_role;
revoke insert (email, pending_display_name, pending_phone_number) on public.teachers
  from public, anon, authenticated, service_role;
revoke update on public.teachers from service_role;

revoke execute on function public.record_teacher_invite_acceptance(text, uuid, uuid)
  from public, anon, authenticated, service_role;
revoke execute on function public.activate_teacher(uuid, uuid)
  from public, anon, authenticated, service_role;
