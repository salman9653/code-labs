'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, LayoutDashboard, LogOut, Settings } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { authApi } from '@/features/auth/paths';
import styles from './profile-menu.module.css';

export function ProfileMenu({ name, email, variant = 'header' }: { name: string; email: string; variant?: 'header' | 'sidebar' }) {
  const sidebar = variant === 'sidebar';
  const [signingOut, setSigningOut] = useState(false);
  const signOutForm = useRef<HTMLFormElement>(null);
  const initials = name.trim().split(/\s+/).slice(0, 2)
    .map((word) => Array.from(word)[0]).join('').toLocaleUpperCase();

  return (
    <DropdownMenu.Root modal={false}>
      <form ref={signOutForm} method="post" action={authApi.logout} hidden />
      <DropdownMenu.Trigger className={sidebar ? `${styles.trigger} ${styles.sidebarTrigger}` : styles.trigger} aria-label={`Account menu for ${name}`}>
        <span className={styles.avatar} aria-hidden="true">{initials}</span>
        <span className={styles.triggerIdentity}>
          <span className={styles.name}>{name}</span>
          {email && <span className={styles.email}>{email}</span>}
        </span>
        <ChevronDown className={styles.caret} aria-hidden="true" />
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content side={sidebar ? 'top' : 'bottom'} align={sidebar ? 'start' : 'end'} sideOffset={8} collisionPadding={12} className={sidebar ? `${styles.menu} ${styles.sidebarMenu}` : styles.menu}>
          <div className={styles.menuIdentity}>
            <p className={styles.name}>{name}</p>
            {email && <p className={styles.email}>{email}</p>}
          </div>
          <DropdownMenu.Separator className={styles.separator} />
          {sidebar ? <DropdownMenu.Item disabled className={styles.item}>
            <Settings aria-hidden="true" />
            Settings <small className={styles.comingSoon}>Coming soon</small>
          </DropdownMenu.Item> : <DropdownMenu.Item asChild className={styles.item}>
            <Link href="/dashboard">
              <LayoutDashboard aria-hidden="true" />
              Dashboard
            </Link>
          </DropdownMenu.Item>}
          <DropdownMenu.Item
            disabled={signingOut}
            className={styles.item}
            onSelect={(event) => {
              event.preventDefault();
              setSigningOut(true);
              signOutForm.current?.requestSubmit();
            }}
          >
            <LogOut aria-hidden="true" />
            {signingOut ? 'Logging out…' : 'Log out'}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
