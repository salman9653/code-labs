'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ShareLinkDialog } from '@/components/ui/share-link-dialog';

export function Share({ url, label, email }: { url: string; label: string; email?: string }) {
  const [open, setOpen] = useState(false);
  return <ShareLinkDialog open={open} onOpenChange={setOpen} trigger={<Button type="button" variant="outline">{label}</Button>}
    title={label} url={url} emailTo={email}
    description={email ? 'Share this link privately with the intended recipient.' : 'Families can open this page and verify the email on your roster.'} />;
}
