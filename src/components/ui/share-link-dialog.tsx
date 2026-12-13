'use client';

import { useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Copy, Mail, MessageCircle, Share2, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { Button } from '@/components/ui/button';

type ShareLinkDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactElement;
  title: string;
  description: string;
  url?: string;
  message?: string;
  emailTo?: string;
  emailSubject?: string;
  children?: ReactNode;
};

export function ShareLinkDialog({
  open, onOpenChange, trigger, title, description, url, message, emailTo, emailSubject, children,
}: ShareLinkDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-popover p-5 text-left text-popover-foreground shadow-xl sm:p-6">
          <Dialog.Title className="pr-12 font-heading text-2xl font-medium tracking-normal">{title}</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-muted-foreground">{description}</Dialog.Description>
          {url && <ShareLinkOptions key={url} url={url} message={message} emailTo={emailTo} emailSubject={emailSubject ?? title} />}
          {children}
          <Dialog.Close asChild>
            <Button type="button" variant="ghost" size="icon" className="absolute top-2 right-2 size-11" aria-label="Close share dialog">
              <X aria-hidden="true" />
            </Button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ShareLinkOptions({
  url, message, emailTo, emailSubject,
}: { url: string; message?: string; emailTo?: string; emailSubject: string }) {
  const linkInput = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState('');
  const body = message ? `${message}\n\n${url}` : url;
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(body)}`;
  const to = encodeURIComponent(emailTo ?? '').replace(/%40/g, '@');
  const email = `mailto:${to}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(body)}`;
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setFeedback('Link copied.');
    } catch {
      linkInput.current?.focus();
      linkInput.current?.select();
      setFeedback('The link is selected. Use your device’s copy command.');
    }
  }

  async function shareOnDevice() {
    try {
      await navigator.share({ title: emailSubject, text: message, url });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setFeedback('Device sharing is unavailable. You can copy the link instead.');
      }
    }
  }

  return (
    <div className="mt-5 space-y-3">
      <label className="grid gap-1.5 text-sm font-bold">
        Share link
        <input
          ref={linkInput}
          readOnly
          type="url"
          value={url}
          onFocus={(event) => event.currentTarget.select()}
          className="h-11 w-full min-w-0 truncate rounded-lg border border-input bg-background px-3 font-normal text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" className="h-11 gap-2 px-2" onClick={copyLink}>
          <Copy aria-hidden="true" /> Copy link
        </Button>
        <Button asChild variant="outline" className="h-11 gap-2 px-2">
          <a href={whatsapp} target="_blank" rel="noreferrer">
            <MessageCircle aria-hidden="true" /> WhatsApp
          </a>
        </Button>
        <Button asChild variant="outline" className="h-11 gap-2 px-2">
          <a href={email}><Mail aria-hidden="true" /> Email</a>
        </Button>
        {canShare && (
          <Button type="button" variant="outline" className="h-11 gap-2 px-2" onClick={shareOnDevice}>
            <Share2 aria-hidden="true" /> More options
          </Button>
        )}
      </div>
      {feedback && <p role="status" className="text-sm text-muted-foreground">{feedback}</p>}
    </div>
  );
}
