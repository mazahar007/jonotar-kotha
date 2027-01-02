'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { IconAlert, IconChevronRight, IconX } from './icons';

interface Broadcast {
  id: number;
  title: string;
  body: string;
}

const DISMISS_KEY = 'jk-dismissed-broadcasts';

/**
 * A live notice for the area, right under the header. Shown only while there is one;
 * ✕ hides that notice in this browser. (The old strip's fixed links are in the services grid now.)
 */
export default function EmergencyStrip({ first = [] }: { /** what the server already knew */ first?: Broadcast[] }) {
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>(first);
  const [dismissed, setDismissed] = useState<number[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DISMISS_KEY);
      if (raw) setDismissed(JSON.parse(raw) as number[]);
    } catch {
      /* ignore */
    }
    fetch('/api/broadcasts?division_id=8&district_id=1&upazila_id=1', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d)) setBroadcasts(d);
      })
      .catch(() => {});
  }, []);

  function dismiss(id: number) {
    const next = [...dismissed, id];
    setDismissed(next);
    try {
      localStorage.setItem(DISMISS_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }

  const visible = broadcasts.filter((b) => !dismissed.includes(b.id));
  const b = visible[0];

  if (!b) return null;
  return (
    <section aria-label="জরুরি সতর্কতা" className="mb-5 flex items-center gap-1 rounded-2xl bg-amber-400 pr-1 text-[#2b1a02]">
      <Link href={`/broadcasts/${b.id}`} prefetch={false} className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 px-3.5 py-2">
        <IconAlert className="h-6 w-6 shrink-0" />
        <span className="line-clamp-2 min-w-0 flex-1 text-[15px] font-bold leading-snug">{b.title}</span>
        <IconChevronRight className="h-5 w-5 shrink-0" />
      </Link>
      <button type="button" onClick={() => dismiss(b.id)} aria-label="সতর্কতা বন্ধ করুন" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-black/10">
        <IconX className="h-5 w-5" />
      </button>
    </section>
  );
}
