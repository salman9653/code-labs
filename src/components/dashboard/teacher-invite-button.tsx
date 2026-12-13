'use client';

import { useState, useTransition } from 'react';
import { Share2 } from 'lucide-react';
import { createTeacherInviteLink } from '@/app/(dashboard)/dashboard/(school)/teachers/actions';
import { Button } from '@/components/ui/button';
import { ShareLinkDialog } from '@/components/ui/share-link-dialog';

type TeacherInviteButtonProps = {
  teacherId: string;
  recipient: string;
  email: string;
  hasInvite: boolean;
  enabled: boolean;
};

export function TeacherInviteButton({ teacherId, recipient, email, hasInvite, enabled }: TeacherInviteButtonProps) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState<string>();
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  function generateLink() {
    setError('');
    startTransition(async () => {
      try {
        const result = await createTeacherInviteLink(teacherId);
        if ('url' in result) setUrl(result.url);
        else setError(result.error);
      } catch {
        setError('Couldn’t create the invitation link. Try again.');
      }
    });
  }

  function changeOpen(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen && enabled && !hasInvite && !url && !pending && !error) generateLink();
  }

  return (
    <ShareLinkDialog
      open={open}
      onOpenChange={changeOpen}
      trigger={(
        <Button type="button" variant="outline" aria-label={`Invite ${recipient}`} className="h-11 px-2 sm:gap-2 sm:px-3">
          <Share2 aria-hidden="true" className="hidden sm:block" /> Invite
        </Button>
      )}
      title="Share teacher invitation"
      description={`Share this one-time activation link privately with ${email}.`}
      url={url}
      message="You’re invited to teach on Code Labs. Open this link to activate your teacher account."
      emailTo={email}
      emailSubject="You’re invited to teach on Code Labs"
    >
      {pending && <p role="status" className="mt-5 text-sm text-muted-foreground">Creating invitation link…</p>}
      {!enabled && (
        <p className="mt-5 text-sm text-muted-foreground">Set SUPABASE_SECRET_KEY on the server to create invitation links.</p>
      )}
      {error && <p role="alert" className="mt-5 text-sm font-bold text-destructive">{error}</p>}
      {enabled && !pending && !url && (hasInvite || error) && (
        <div className="mt-5 space-y-3">
          {hasInvite && <p className="text-sm text-muted-foreground">Creating a new link will replace the previous one.</p>}
          <Button type="button" className="h-11 px-4" onClick={generateLink}>
            {hasInvite ? 'Create new link' : 'Try again'}
          </Button>
        </div>
      )}
    </ShareLinkDialog>
  );
}
