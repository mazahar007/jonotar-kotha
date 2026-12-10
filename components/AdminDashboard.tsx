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

async function count(url: string, pick: (d: unknown) => number): Promise<number | null> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    return pick(await res.json());
  } catch {
    return null;
  }
}

const len = (d: unknown) => (Array.isArray(d) ? d.length : 0);

/** Quick-publish shortcuts: [label, tab, open the generic "add" form]. */
const QUICK: [string, string, boolean][] = [
  ['জরুরি ঘোষণা', 'broadcasts', false],
  ['সোশ্যাল পোস্ট', 'social', false],
  ['নোটিফিকেশন', 'push', false],
  ['জরিপ', 'surveys', false],
  ['রিপোর্ট', 'reports', true],
  ['রক্তদাতা', 'donors', true],
  ['স্বেচ্ছাসেবক', 'volunteers', true],
  ['গাইড', 'guides', true],
  ['নিরাপদ আশ্রয়', 'shelters', true],
  ['রোড / মোড়', 'roads', false],
];

/**
 * Admin dashboard (mzsalumni-style): welcome, "যা অনুমোদনের অপেক্ষায় আছে"
 * count cards, site status cards, and "নতুন কিছু প্রকাশ করুন" shortcuts.
 * Every card opens its section.
 */
export default function AdminDashboard({ onGo }: { onGo: Go }) {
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
      const now = Date.now();
      const [reports, social, sos, comments, members, broadcasts, surveys, live, pendingMembers, unreadMsgs] = await Promise.all([
        count('/api/reports', (d) => (Array.isArray(d) ? d.filter((r: { moderation?: string }) => r.moderation === 'pending').length : 0)),
        count('/api/social-posts?status=pending&limit=100', len),
        count('/api/sos-alerts', len),
        count('/api/admin/comments', len),
        count('/api/members/stats', (d) => Number((d as { total?: number })?.total ?? 0)),
        count('/api/admin/broadcasts', (d) =>
          Array.isArray(d) ? d.filter((b: { expires_at?: string }) => b.expires_at && new Date(b.expires_at).getTime() > now).length : 0
        ),
        count('/api/surveys', (d) => (Array.isArray(d) ? d.filter((s: { status?: string }) => s.status === 'active').length : 0)),
        count('/api/admin/live-shares', len),
        count('/api/members', (d) => (Array.isArray(d) ? d.filter((m: { access?: string }) => m.access === 'pending').length : 0)),
        count('/api/admin/messages', (d) => (Array.isArray(d) ? d.reduce((n: number, t: { unread?: number }) => n + (t.unread ?? 0), 0) : 0)),
      ]);
      if (!alive) return;
      const v: Record<string, number | null> = { reports, social, sos, comments, members, broadcasts, surveys, live, pendingMembers, unreadMsgs };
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
