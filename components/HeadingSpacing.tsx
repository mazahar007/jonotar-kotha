'use client';

import { useEffect } from 'react';

/**
 * Applies the headline line height chosen in admin → হোম সেকশন. The last choice is also kept in
 * this browser (and applied before the first paint by the script in the layout), so no page jumps.
 */
/** Admin → সেটিংস → থিম: the default theme and whether visitors can switch. Applied right away and remembered for the next visit. */
function applyThemeConfig(def: string, allow: boolean, rev: string) {
  const d = def === 'light' || def === 'system' ? def : 'dark';
  const el = document.documentElement;
  try {
    // the admin changed the theme settings since this browser last looked: forget its own saved choice once
    if (localStorage.getItem('jk_theme_rev') !== rev) {
      if (localStorage.getItem('jk_theme_rev') !== null || rev !== '0') localStorage.removeItem('jk-theme');
      localStorage.setItem('jk_theme_rev', rev);
    }
    localStorage.setItem('jk_theme_cfg', JSON.stringify({ d, s: allow ? '1' : '0' }));
  } catch {
    /* private mode */
  }
  if (allow) el.removeAttribute('data-theme-lock');
  else el.setAttribute('data-theme-lock', '1');
  const p = location.pathname;
  if (p === '/login' || p === '/admin' || p.startsWith('/admin/')) return; // these pages stay light
  let saved: string | null = null;
  try {
    saved = allow ? localStorage.getItem('jk-theme') : null;
  } catch {
    /* ignore */
  }
  const dark = saved === 'light' ? false : saved === 'dark' ? true : d === 'light' ? false : d === 'system' ? !window.matchMedia('(prefers-color-scheme: light)').matches : true;
  el.classList.toggle('dark', dark);
}

export default function HeadingSpacing() {
  useEffect(() => {
    fetch('/api/settings', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (s && typeof s.theme_default === 'string') applyThemeConfig(s.theme_default, s.theme_switch !== '0', String(s.theme_rev ?? '0'));
        const o = s && typeof s.orbit_seconds === 'string' ? Number(s.orbit_seconds) : NaN;
        if (o >= 5 && o <= 120) {
          document.documentElement.style.setProperty('--orbit-s', `${o}s`);
          try {
            localStorage.setItem('jk_orbit_s', String(o));
          } catch {
            /* private mode */
          }
        }
        const v = s && typeof s.heading_lh === 'string' ? s.heading_lh : null;
        if (!v || !(+v >= 1 && +v <= 1.6)) return;
        document.documentElement.style.setProperty('--head-lh', v);
        try {
          localStorage.setItem('jk_head_lh', v);
        } catch {
          /* private mode */
        }
      })
      .catch(() => {});
  }, []);
  return null;
}
