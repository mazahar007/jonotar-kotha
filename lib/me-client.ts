'use client';

import { getStoredToken } from './member';

/**
 * One shared "who am I" request per page view: every like / verify button on
 * a page used to ask /api/members/me on its own, which made them slow to wake up.
 */
type Me = { id: number } | null;
let pending: Promise<Me> | null = null;

export function getMe(): Promise<Me> {
  // not logged in in this browser: nothing to ask the server
  if (!getStoredToken()) return Promise.resolve(null);
  if (!pending) {
    pending = fetch('/api/members/me', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => (d && typeof d.id === 'number' ? { id: d.id } : null))
      .catch(() => null);
  }
  return pending;
}

/** Tell every copy of a counter on the page (card + detail box) about a change. */
export function broadcast<T>(name: string, detail: T) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}
export function listen<T>(name: string, fn: (d: T) => void) {
  const h = (e: Event) => fn((e as CustomEvent<T>).detail);
  window.addEventListener(name, h);
  return () => window.removeEventListener(name, h);
}
