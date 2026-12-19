'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { MunicipalityUpdate } from '@/lib/types';
import { IconAlert, IconMegaphone, IconPhone, IconShield, IconX } from './icons';

interface Broadcast {
  id: number;
  title: string;
  body: string;
}

const DISMISS_KEY = 'jk-dismissed-broadcasts';

/**
 * Phase 21d — unified emergency quick-action strip (user-annotated correction).
 * Phase 21q: ALL 4 columns follow the সমাধান ট্র্যাকার card style per user
 * Phase 21u: sample stats-strip style (user: "১ম ছবির স্যাম্পল এর মত করে বানিয়ে দাও")
 * — compact centered cells (tinted icon tile + big bold title + muted subtitle),
 * whole cell is the link; inner boxes + blue link rows removed for the clean
 * sample look. 20px radius + hairline dividers kept.
 * ("সবগুলো এই স্টাইলে হবে। টেক্সট এন্ড ডিজাইন। বক্সের ৪ কোনা ২০ pixels radio"):
 * icon-left header row + dark inner box (rounded 20px) + blue link.
 * Tracker column's strip-level anchor was removed with the right-rail card;
 * its inner box now links to /reports.
 */
export default function EmergencyStrip({ updates }: { updates: MunicipalityUpdate[] }) {
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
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

  const items = [
    {
      key: 'alert',
      href: b ? `/broadcasts/${b.id}` : '/broadcasts',
      title: 'জরুরি সতর্কতা',
      sub: b ? b.title : 'এলাকার জরুরি ঘোষণা',
      Icon: IconAlert,
      tile: 'bg-amber-500/15 text-amber-400 ring-amber-500/25',
      glow: 'from-amber-500/15',
      live: !!b,
    },
    { key: 'call', href: '/sos', title: 'জরুরি কল', sub: '১ ট্যাপে কল করুন', Icon: IconPhone, tile: 'bg-red-500/15 text-red-400 ring-red-500/25', glow: 'from-red-500/15', live: false },
    { key: 'travel', href: '/travel', title: 'ভ্রমণ গাইড', sub: 'দর্শনীয় স্থান ও যাতায়াত', Icon: IconMegaphone, tile: 'bg-blue-500/15 text-blue-400 ring-blue-500/25', glow: 'from-blue-500/15', live: false },
    { key: 'track', href: '/reports', title: 'সমাধান ট্র্যাকার', sub: 'পৌরসভা কোন রিপোর্টে কী করল', Icon: IconShield, tile: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/25', glow: 'from-emerald-500/15', live: false },
  ];

  /* Quick-access cards inside the hero: icon + title + subtitle + arrow,
     each with its own colour; 2 columns on phones, 4 on desktop. */
  return (
    <section aria-label="দ্রুত সেবা" className="quick-strip">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {items.map(({ key, href, title, sub, Icon, tile, glow, live }) => (
          <div key={key} className="relative">
            <Link
              href={href}
              aria-label={title}
              className="group relative flex h-full flex-col gap-3 overflow-hidden rounded-2xl border border-line bg-surface/80 p-4 shadow-lg shadow-black/10 backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:border-line-strong hover:shadow-xl sm:p-5 lg:flex-row lg:items-center lg:gap-4"
            >
              <span aria-hidden className={`pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-gradient-to-br ${glow} to-transparent blur-2xl transition-opacity duration-300 group-hover:opacity-100 lg:opacity-60`} />
              <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset sm:h-12 sm:w-12 ${tile}`}>
                <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
                {live && (
                  <span className="absolute -right-1 -top-1 flex h-3 w-3">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-60" />
                    <span className="relative inline-flex h-3 w-3 rounded-full bg-amber-400 ring-2 ring-[var(--bg)]" />
                  </span>
                )}
              </span>
              <span className="relative min-w-0 flex-1">
                <span className="block text-base font-bold leading-snug text-ink sm:text-lg">{title}</span>
                <span className="mt-0.5 line-clamp-2 block text-xs leading-snug text-ink-soft sm:text-sm">{sub}</span>
              </span>
              <svg aria-hidden className="relative hidden h-5 w-5 shrink-0 text-ink-soft transition-transform duration-300 group-hover:translate-x-1 group-hover:text-ink lg:block" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
              </svg>
            </Link>
            {key === 'alert' && b && (
              <button
                type="button"
                onClick={() => dismiss(b.id)}
                aria-label="সতর্কতা বন্ধ করুন"
                className="absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-overlay text-ink-soft transition hover:bg-overlay-strong hover:text-ink"
              >
                <IconX className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
