'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { workspaceCommand } from './actions';
import { parseRosterCsv } from './roster';

export function RosterImport({ school, path }: { school: string; path: string }) {
  const [csv, setCsv] = useState('');
  const [preview, setPreview] = useState<ReturnType<typeof parseRosterCsv>>([]);
  const [error, setError] = useState('');
  function prepare() {
    try {
      setPreview(parseRosterCsv(csv));
      setError('');
    } catch (problem) {
      setPreview([]);
      setError(problem instanceof Error ? problem.message : 'Check the CSV.');
    }
  }
  return <div className="space-y-3">
    <label className="block text-sm font-bold">Upload roster CSV
      <input type="file" accept=".csv,text/csv" className="block max-w-full pt-2"
        onChange={async event => {
          const file = event.currentTarget.files?.[0];
          setPreview([]);
          if (!file) return;
          if (file.size > 100_000) { setError('Use a CSV under 100 KB.'); return; }
          try { setCsv(await file.text()); setError(''); } catch { setError('Could not read this CSV.'); }
        }} />
    </label>
    <label className="block text-sm font-bold">Or paste CSV with header ref,name,grade,email
      <textarea value={csv} onChange={event => { setCsv(event.target.value); setPreview([]); }} rows={4}
        className="mt-1 block w-full rounded-xl border border-input bg-background p-3 font-normal" />
    </label>
    <Button type="button" onClick={prepare} variant="outline">Preview import</Button>
    {error && <p role="alert">{error}</p>}
    {preview.length > 0 && <form className="grid gap-3" action={workspaceCommand.bind(null, 'school', 'roster_import', path)}>
      <input type="hidden" name="organization_id" value={school} /><input type="hidden" name="csv" value={csv} />
      <p role="status">{preview.length} learner records ready to import.</p>
      <ul className="max-h-56 overflow-y-auto rounded-lg bg-muted p-3 text-sm">
        {preview.map(row => <li key={row.ref}>{row.ref} · {row.name} · {row.grade}</li>)}
      </ul>
      <Button className="justify-self-start" type="submit">Import roster</Button>
    </form>}
  </div>;
}
