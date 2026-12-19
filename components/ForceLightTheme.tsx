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
      let cfg: { d?: string; s?: string } = {};
      try {
        t = localStorage.getItem('jk-theme');
        cfg = JSON.parse(localStorage.getItem('jk_theme_cfg') || '{}');
      } catch {
        /* ignore */
      }
      const saved = cfg.s === '0' ? null : t;
      const d = cfg.d === 'light' || cfg.d === 'system' ? cfg.d : 'dark';
      const dark = saved === 'light' ? false : saved === 'dark' ? true : d === 'light' ? false : d === 'system' ? !window.matchMedia('(prefers-color-scheme: light)').matches : true;
      root.classList.toggle('dark', dark);
    };
  }, []);
  return null;
}
