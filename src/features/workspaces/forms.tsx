import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { workspaceCommand } from './actions';

const fieldStyle = 'min-h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 py-2 text-foreground';
export const panel = 'min-w-0 rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-6';

export function Field({ label, ...props }: ComponentProps<'input'> & { label: string }) {
  return <label className="grid gap-1.5 text-sm font-bold">{label}<input {...props} className={fieldStyle} /></label>;
}

export function TextField({ label, ...props }: ComponentProps<'textarea'> & { label: string }) {
  return <label className="grid gap-1.5 text-sm font-bold">{label}<textarea rows={3} {...props} className={fieldStyle} /></label>;
}

export function Choice({ label, children, ...props }: ComponentProps<'select'> & { label: string }) {
  return <label className="grid gap-1.5 text-sm font-bold">{label}<select {...props} className={fieldStyle}>{children}</select></label>;
}

export type Messages = { notice?: string; error?: string };
export function Notices({ notice, error }: Messages) {
  return <>
    {error && <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-foreground">{error}</p>}
    {notice && <p role="status" className="rounded-xl border border-border bg-muted p-3 text-foreground">{notice}</p>}
  </>;
}

export function CommandForm({ domain, op, to, values, submit, children, inline = false }: {
  domain: 'school' | 'class' | 'billing'; op: string; to: string; values?: Record<string, string | number>;
  submit: string; children?: ReactNode; inline?: boolean;
}) {
  return <form action={workspaceCommand.bind(null, domain, op, to)} className={inline ? 'flex flex-wrap items-end gap-2' : 'grid gap-3'}>
    {Object.entries(values ?? {}).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
    {children}
    <Button type="submit" variant={inline ? 'outline' : 'default'} className="justify-self-start">{submit}</Button>
  </form>;
}

export function Section({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return <section id={id} className={panel}>
    <h2 className="mb-4 font-heading text-xl font-semibold">{title}</h2>
    <div className="space-y-4">{children}</div>
  </section>;
}

export function Status({ children }: { children: ReactNode }) {
  return <span className="inline-flex rounded-full bg-muted px-2.5 py-1 text-xs font-semibold capitalize">{children}</span>;
}

export function priceText(minor: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(minor / 100);
}

export function timeText(time: string, timeZone = 'Asia/Kolkata') {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(new Date(time));
}
