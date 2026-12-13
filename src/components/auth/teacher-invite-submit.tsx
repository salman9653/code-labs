'use client';

import { ArrowRight } from 'lucide-react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';
import styles from './teacher-invite-view.module.css';

export function TeacherInviteSubmit({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" disabled={pending} aria-busy={pending} className={styles.submit}>
      {pending ? pendingLabel : label}
      <ArrowRight aria-hidden="true" />
    </Button>
  );
}
