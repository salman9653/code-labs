import type { ReactNode } from 'react';
import { Header } from '@/components/landing/header';

type PublicContentProps = { title: string; description?: string; children: ReactNode };

export function PublicContent({ title, description, children }: PublicContentProps) {
  return <div className="shell mx-auto grid w-full max-w-4xl gap-6 py-10 sm:py-16">
    <div className="space-y-3">
      <h1 className="font-heading text-4xl font-medium tracking-tight sm:text-6xl">{title}</h1>
      {description && <p className="max-w-2xl text-lg text-muted-foreground">{description}</p>}
    </div>
    {children}
  </div>;
}

export function PublicFrame(props: PublicContentProps) {
  return <><Header /><main><PublicContent {...props} /></main></>;
}
