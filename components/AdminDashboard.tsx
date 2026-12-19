'use client';

import { useEffect, useState } from 'react';
import { bnNum } from '@/lib/time';

type Go = (tab: string, add?: boolean) => void;

interface Card {
  key: string;
  label: string;
  tab: string;
  value: number | null;
  tone: string;
}


/** Quick-publish shortcuts: [label, tab, open the generic "add" form]. */
const QUICK: [string, string, boolean][] = [
  ['জরুরি ঘোষণা', 'broadcasts', false],
  ['সোশ্যাল পোস্ট', 'social', false],
  ['নোটিফিকেশন', 'push', false],
  ['জরিপ', 'surveys', false],
  ['রিপোর্ট', 'reports', true],
  ['রক্তদাতা', 'donors', true],
  ['স্বেচ্ছাসেবক', 'volunteers', true],
  ['নিরাপদ আশ্রয়', 'shelters', true],
  ['রোড / মোড়', 'roads', false],
];

/**
 * Admin dashboard (mzsalumni-style): welcome, "যা অনুমোদনের অপেক্ষায় আছে"
 * count cards, site status cards, and "নতুন কিছু প্রকাশ করুন" shortcuts.
 * Every card opens its section.
 */
export default function AdminDashboard({ onGo, groups = [] }: { onGo: Go; groups?: { title: string; items: { id: string; label: string }[] }[] }) {
  const [pending, setPending] = useState<Card[]>([
    { key: 'reports', label: 'অনুমোদনের অপেক্ষায় রিপোর্ট', tab: 'reports', value: null, tone: 'text-amber-400' },
    { key: 'social', label: 'অপেক্ষমাণ সোশ্যাল পোস্ট', tab: 'social', value: null, tone: 'text-sky-400' },
    { key: 'sos', label: 'SOS অ্যালার্ট', tab: 'sos', value: null, tone: 'text-red-400' },
    { key: 'comments', label: 'রিপোর্টের মন্তব্য', tab: 'comments', value: null, tone: 'text-violet-400' },
    { key: 'pendingMembers', label: 'অনুমোদনের অপেক্ষায় সদস্য', tab: 'members', value: null, tone: 'text-amber-400' },
    { key: 'unreadMsgs', label: 'না-পড়া বার্তা', tab: 'messages', value: null, tone: 'text-brand' },
  ]);
  const [status, setStatus] = useState<Card[]>([
    { key: 'members', label: 'নিবন্ধিত সদস্য', tab: 'members', value: null, tone: 'text-emerald-400' },
    { key: 'broadcasts', label: 'সক্রিয় জরুরি ঘোষণা', tab: 'broadcasts', value: null, tone: 'text-red-400' },
    { key: 'surveys', label: 'চলমান জরিপ', tab: 'surveys', value: null, tone: 'text-violet-400' },
    { key: 'live', label: 'চলমান লাইভ লোকেশন', tab: 'sos', value: null, tone: 'text-sky-400' },
  ]);

  useEffect(() => {
    let alive = true;
    (async () => {
      // one request for every counter (it used to be ten, some downloading whole lists)
      let v: Record<string, number | null> = {};
      try {
        const res = await fetch('/api/admin/overview', { cache: 'no-store' });
        if (res.ok) v = await res.json();
      } catch {
        /* the cards keep showing "…" */
      }
      if (!alive) return;
      setPending((cs) => cs.map((c) => ({ ...c, value: v[c.key] })));
      setStatus((cs) => cs.map((c) => ({ ...c, value: v[c.key] })));
    })();
    return () => {
      alive = false;
    };
  }, []);

  const cardGrid = (cards: Card[]) => (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {cards.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={() => onGo(c.tab)}
          className="rounded-2xl border border-line bg-surface p-5 text-left transition hover:-translate-y-0.5 hover:border-line-strong"
        >
          <span className={`block text-3xl font-bold ${c.tone}`}>{c.value == null ? '…' : bnNum(c.value)}</span>
          <span className="mt-2 block text-sm text-ink">{c.label}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl">
          স্বাগতম, <span className="text-gradient">অ্যাডমিন</span>
        </h1>
        <p className="mt-1 text-sm text-ink-soft">জনতার কথা — সব কিছু এক জায়গা থেকে পরিচালনা করুন</p>
      </div>

      <section>
        <p className="mb-3 text-sm text-ink-soft">যা অনুমোদনের অপেক্ষায় আছে:</p>
        {cardGrid(pending)}
      </section>

      <section>
        <p className="mb-3 text-sm text-ink-soft">সাইটের অবস্থা:</p>
        {cardGrid(status)}
      </section>

      {groups.length > 0 && (
        <section data-testid="admin-all-options">
          <h2 className="mb-3 text-lg font-bold text-ink">সব অপশন</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {groups.map((g) => (
              <div key={g.title} className="rounded-2xl border border-line bg-surface p-4">
                <p className="mb-2 text-sm font-bold text-ink">{g.title}</p>
                <div className="flex flex-wrap gap-2">
                  {g.items.map((it) => (
                    <button key={it.id} type="button" onClick={() => onGo(it.id)} className="rounded-full bg-overlay px-3.5 py-2 text-sm font-semibold text-ink transition hover:bg-brand/15 hover:text-brand">
                      {it.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-bold text-ink">নতুন কিছু প্রকাশ করুন</h2>
        <div className="flex flex-wrap gap-2">
          {QUICK.map(([label, tab, add]) => (
            <button
              key={label}
              type="button"
              onClick={() => onGo(tab, add)}
              className="rounded-full border border-brand/40 px-4 py-2 text-sm font-semibold text-brand transition hover:bg-brand/10"
            >
              + {label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
