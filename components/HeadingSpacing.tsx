'use client';

import { useEffect } from 'react';

/**
 * Applies the headline line height chosen in admin → হোম সেকশন. The last choice is also kept in
 * this browser (and applied before the first paint by the script in the layout), so no page jumps.
 */
export default function HeadingSpacing() {
  useEffect(() => {
    fetch('/api/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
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
