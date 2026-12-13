import type { ReactNode } from 'react';
import { ThemeSelector } from '@/app/theme-selector';
import { Brand } from '@/components/landing/brand';

export function AuthCard({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <main className="mx-auto w-full max-w-5xl px-5 pb-12 sm:px-8">
    <header className="flex min-h-18 items-center justify-between gap-4">
      <Brand href="/" />
      <ThemeSelector />
    </header>
    <section className="mx-auto mt-6 grid max-w-lg gap-5 rounded-3xl border border-border bg-card p-6 text-card-foreground sm:mt-14 sm:p-9" aria-labelledby="auth-card-title">
      <div className="space-y-2">
        <h1 id="auth-card-title" className="text-balance font-heading text-3xl font-medium sm:text-4xl">{title}</h1>
        <p className="text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  </main>;
}
