'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import styles from './landing-header.module.css';

export function StickyHeader({ children }: { children: ReactNode }) {
  const marker = useRef<HTMLSpanElement>(null);
  const [floating, setFloating] = useState(false);

  useEffect(() => {
    const target = marker.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setFloating(!entry.isIntersecting), {
      rootMargin: '36px 0px 0px 0px',
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  return <>
    <span aria-hidden="true" ref={marker} className={styles.marker} />
    <header className={styles.header} data-floating={floating}>
      <div className={`nav shell ${styles.panel}`}>{children}</div>
    </header>
  </>;
}
