'use client';

import { useEffect } from 'react';

/**
 * The admin panel (and its login) always uses the light theme, whatever the
 * visitor picked on the public site. On leaving, the site's own choice
 * (localStorage `jk-theme`, dark by default) comes back.
 */
export default function ForceLightTheme() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark');
    return () => {
      let t: string | null = null;
      try {
        t = localStorage.getItem('jk-theme');
      } catch {
        /* ignore */
      }
      root.classList.toggle('dark', t !== 'light');
    };
  }, []);
  return null;
}
