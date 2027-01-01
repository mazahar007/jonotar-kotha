'use client';

import { useEffect, useState } from 'react';
import DoneButton from './DoneButton';
import { catEmoji } from './ListingCard';
import { IconChevronDown } from '../icons';
import { getStoredToken } from '@/lib/member';
import { KINDS, isDone, type Listing, type ListingKind } from '@/lib/listings-types';
import { bnNum } from '@/lib/time';

const STATE: Record<Listing['status'], [string, string]> = { pending: ['এডমিন দেখছেন', 'chip-amber'], approved: ['দেখাচ্ছে', 'chip-green'], rejected: ['প্রকাশ হয়নি', 'chip-red'] };

/** What the member posted here: is it out yet, and one press when it is over. */
export default function MyPosts({ kinds, refresh, onOpen }: { kinds: ListingKind[]; refresh: number; onOpen: (l: Listing) => void }) {
  const [rows, setRows] = useState<Listing[]>([]);
  const [open, setOpen] = useState(false);
  const key = kinds.join();
  useEffect(() => {
    const t = getStoredToken();
    let on = true;
    fetch(`/api/listings/mine?kinds=${key}`, { headers: t ? { 'x-member-token': t } : {} })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => on && setRows(d?.rows ?? []))
      .catch(() => null);
    return () => {
      on = false;
    };
  }, [key, refresh]);
  if (!rows.length) return null;
  return (
    <section className="jk-card jk-solid mt-4 overflow-hidden" data-testid="my-posts">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex min-h-[52px] w-full items-center gap-2 px-4 text-left text-base font-bold text-ink">
        <span className="min-w-0 flex-1">আমার দেওয়া খবর ({bnNum(rows.length)})</span>
        <IconChevronDown className={`h-5 w-5 text-ink-soft transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul className="divide-y divide-[color:var(--line)] border-t border-line">
          {rows.map((l) => {
            const [text, tone] = isDone(l) ? [KINDS[l.kind].done!.label, 'chip-green'] : STATE[l.status];
            return (
              <li key={l.id} className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center">
                <button type="button" onClick={() => onOpen(l)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span className="text-2xl" aria-hidden>{catEmoji(l)}</span>
                  <span className="min-w-0">
                    <span className="block break-words text-base font-bold leading-snug text-ink">{l.title}</span>
                    <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[13px] font-bold ${tone}`}>{text}</span>
                  </span>
                </button>
                <DoneButton key={`${l.id}${isDone(l)}`} l={l} small onSaved={(n) => setRows((r) => r.map((x) => (x.id === n.id ? n : x)))} />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
