'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown, ChevronUp, type LucideIcon } from 'lucide-react';
import styles from './landing-page.module.css';

export type ProjectExample = { title: string; summary: string; Icon: LucideIcon };

function projectOffset(viewport: HTMLDivElement, project: HTMLElement) {
  return project.offsetTop - (viewport.clientHeight - project.offsetHeight) / 2;
}

export function ProjectExamples({ workspace, projects }: { workspace: string; projects: ProjectExample[] }) {
  const viewport = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const start = projects.length > 1 ? 1 : 0;
  const [current, setCurrent] = useState(start);
  const id = useId();

  useEffect(() => {
    const box = viewport.current;
    const project = list.current?.children.item(start);
    if (box && project instanceof HTMLElement) box.scrollTop = projectOffset(box, project);
  }, [start]);

  function select(index: number) {
    const box = viewport.current;
    const target = list.current?.children.item(index);
    if (!box || !(target instanceof HTMLElement)) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ top: projectOffset(box, target), behavior: reduced ? 'instant' : 'smooth' });
  }

  function updateCurrent() {
    const box = viewport.current;
    const items = list.current?.children;
    if (!box || !items) return;
    let nearest = 0;
    let distance = Infinity;
    for (const [index, item] of Array.from(items).entries()) {
      if (!(item instanceof HTMLElement)) continue;
      const gap = Math.abs(projectOffset(box, item) - box.scrollTop);
      if (gap < distance) {
        nearest = index;
        distance = gap;
      }
    }
    setCurrent(nearest);
  }

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    const destinations: Partial<Record<string, number>> = {
      ArrowUp: Math.max(0, current - 1),
      ArrowDown: Math.min(projects.length - 1, current + 1),
      Home: 0,
      End: projects.length - 1,
    };
    const target = destinations[event.key];
    if (target === undefined) return;
    event.preventDefault();
    select(target);
  }

  return <div className={styles.projectBrowser}>
    <div className="flex items-center justify-between gap-2">
      <h4 className="text-[.875rem] font-extrabold">Example projects</h4>
      <div className={`flex gap-[.35rem] ${styles.projectButtons}`}>
        <button type="button" aria-label="Previous project" aria-controls={id} disabled={current === 0} onClick={() => select(current - 1)}>
          <ChevronUp aria-hidden="true" className="size-4" />
        </button>
        <button type="button" aria-label="Next project" aria-controls={id} disabled={current === projects.length - 1} onClick={() => select(current + 1)}>
          <ChevronDown aria-hidden="true" className="size-4" />
        </button>
      </div>
    </div>
    <div ref={viewport} id={id} tabIndex={0} role="region" aria-label={`${workspace} project examples`}
      className={styles.projectViewport} onScroll={updateCurrent} onKeyDown={handleKey}>
      <ul ref={list} className={styles.projectList}>
        {projects.map(({ title, summary, Icon }) => <li key={title} className={styles.project}>
          <Icon aria-hidden="true" className={styles.projectIcon} />
          <p><strong>{title}</strong><span>{summary}</span></p>
        </li>)}
      </ul>
    </div>
  </div>;
}
