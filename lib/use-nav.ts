'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_NAV, cleanNav, type NavItem } from './nav-menu';

let once: Promise<NavItem[] | null> | null = null;
const read = () =>
  (once ??= fetch('/api/nav-menu')
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      if (!Array.isArray(d)) return null;
      try {
        localStorage.setItem('jk_nav', JSON.stringify(d));
      } catch {
        /* private mode */
      }
      return cleanNav(d);
    })
    .catch(() => {
      once = null; // offline: try again on the next page
      return null;
    }));

/** The menu from admin → মেনু. The last copy is kept in this browser so nothing flickers; asked for once per visit. */
export function useNav(): NavItem[] {
  const [nav, setNav] = useState<NavItem[]>(DEFAULT_NAV);
  useEffect(() => {
    try {
      const c = localStorage.getItem('jk_nav');
      if (c) setNav(cleanNav(c));
    } catch {
      /* private mode */
    }
    let alive = true;
    read().then((d) => alive && d && setNav(d));
    return () => {
      alive = false;
    };
  }, []);
  return nav;
}
