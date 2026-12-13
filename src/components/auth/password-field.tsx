'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import styles from './auth-page.module.css';

export function PasswordField({ isLogin, errorId }: { isLogin: boolean; errorId?: string }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className={styles.passwordField}>
      <label htmlFor="password">Password</label>
      <div className={styles.passwordInput}>
        <input
          id="password"
          name="password"
          type={visible ? 'text' : 'password'}
          autoComplete={isLogin ? 'current-password' : 'new-password'}
          aria-describedby={errorId}
          aria-invalid={errorId ? true : undefined}
          minLength={isLogin ? undefined : 8}
          required
        />
        <button
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-controls="password"
          onClick={() => setVisible(!visible)}
        >
          <Icon size={20} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
