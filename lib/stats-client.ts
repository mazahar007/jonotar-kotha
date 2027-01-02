'use client';

import { getMe } from './me-client';
import { resolveVoterKey } from './voter';

/**
 * Like and "আমিও দেখেছি" counts for every card on the page, asked for together.
 *
 * Each card used to ask for its own two numbers, so a page with 12 reports made 24 calls. Now the cards
 * that appear at the same moment share one call for the numbers (the same for everyone, so it can be
 * cached), and a second one for "did I press it?" only when this visitor could have pressed something.
 */
export type Kind = 'report' | 'comment';
export interface Stats {
  likes: number;
  verifies: number;
  liked: boolean;
  voted: boolean;
}

const MAX = 20;
const VOTED_KEY = 'jk_has_voted';
const waiting: { kind: Kind; id: string; done: (s: Stats | null) => void }[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

/** Remember that this browser has verified a report without logging in, so its own votes are looked up. */
export function rememberVoted() {
  try {
    localStorage.setItem(VOTED_KEY, '1');
  } catch {
    /* private mode */
  }
}
function hasVotedHere(): boolean {
  try {
    return localStorage.getItem(VOTED_KEY) === '1';
  } catch {
    return false;
  }
}

async function load(items: typeof waiting) {
  const ids = (k: Kind) => [...new Set(items.filter((i) => i.kind === k).map((i) => i.id))].sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));
  const q = new URLSearchParams();
  for (const k of ['report', 'comment'] as const) if (ids(k).length) q.set(k, ids(k).join(','));
  try {
    const me = await getMe();
    const mine = new URLSearchParams(q);
    mine.set('voter_key', resolveVoterKey(me?.id ?? null));
    const [all, own] = await Promise.all([
      fetch(`/api/stats?${q}`).then((r) => (r.ok ? r.json() : null)),
      me || hasVotedHere() ? fetch(`/api/stats/mine?${mine}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)) : null,
    ]);
    for (const i of items) {
      const key = `${i.kind}:${i.id}`;
      const n = all?.[key] as [number, number] | undefined;
      i.done(n ? { likes: n[0], verifies: n[1], liked: !!own?.liked?.includes(key), voted: !!own?.voted?.includes(key) } : null);
    }
  } catch {
    for (const i of items) i.done(null);
  }
}

export function askStats(kind: Kind, id: number | string): Promise<Stats | null> {
  return new Promise((done) => {
    waiting.push({ kind, id: String(id), done });
    timer ??= setTimeout(() => {
      timer = null;
      const batch = waiting.splice(0);
      const keys = [...new Set(batch.map((b) => `${b.kind}:${b.id}`))];
      for (let i = 0; i < keys.length; i += MAX) {
        const part = new Set(keys.slice(i, i + MAX));
        void load(batch.filter((b) => part.has(`${b.kind}:${b.id}`)));
      }
    }, 60);
  });
}
