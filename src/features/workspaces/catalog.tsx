import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { panel, priceText, Status, timeText } from './forms';
import type { Listing } from './server';

export function CatalogCards({ listings }: { listings: Listing[] }) {
  if (!listings.length) return <p className={panel}>There are no bookable batches in this catalog yet.</p>;
  return <ul className="grid gap-4 sm:grid-cols-2">
    {listings.map(entry => <li className={panel + ' flex flex-col gap-3'} key={entry.id}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground">{entry.school}</span>
        <Status>{entry.level || 'Coding'}</Status>
      </div>
      <h2 className="font-heading text-xl font-semibold">{entry.course}</h2>
      <p className="text-sm text-muted-foreground">{entry.label}{entry.first_class && ' · ' + timeText(entry.first_class)}</p>
      <p className="line-clamp-3 break-words text-sm">{entry.summary}</p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="grid"><strong>{entry.price_minor ? priceText(entry.price_minor) : 'Free'}</strong>
          <span className="text-xs text-muted-foreground">{entry.available ? entry.available + ' seats left' : 'Batch full'}</span></div>
        {entry.available > 0 && <Button asChild><Link href={'/checkout/' + entry.id}>{entry.price_minor ? 'Buy course' : 'View class'}</Link></Button>}
      </div>
    </li>)}
  </ul>;
}
