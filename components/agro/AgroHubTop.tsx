'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import CropPriceBoard from '../listings/CropPriceBoard';
import type { AreaValue } from '../listings/AreaFilter';
import { bnNum, timeAgoBn } from '@/lib/time';
import { ALERT_KINDS, QA_TOPICS, type AgroAlert, type Question } from '@/lib/agro-types';

const SEV: Record<AgroAlert['severity'], string> = {
  info: 'border-sky-500/30 bg-sky-500/10',
  warning: 'border-amber-500/40 bg-amber-500/12',
  danger: 'border-red-500/40 bg-red-500/12',
};

import type { HubOption } from '@/lib/agro-hub-extra';

export const AGRO_TILES = [
  { href: '/agro/qa', emoji: '🧑‍🌾', title: 'কৃষি পরামর্শ', text: 'ছবিসহ প্রশ্ন করুন' },
  { href: '/agro/machines', emoji: '🚜', title: 'যন্ত্র ভাড়া', text: 'খালি দিন দেখে বুক করুন' },
  { href: '/agro/coop', emoji: '🤝', title: 'যৌথ বিক্রি', text: 'মিলে বড় চালান' },
  { href: '/agro/services', emoji: '🏛️', title: 'সরকারি কৃষি সেবা', text: 'অফিস, ভর্তুকি, ঋণ' },
  { href: '/agro/bookings', emoji: '🗓️', title: 'আমার বুকিং', text: 'অনুরোধ ও নিশ্চিতকরণ' },
];

export const alertEmoji = (k: string) => ALERT_KINDS.find((x) => x.key === k)?.emoji ?? '📢';
export const topicEmoji = (k: string) => QA_TOPICS.find((x) => x.key === k)?.emoji ?? '❓';

function areaQuery(a: AreaValue) {
  const u = new URLSearchParams();
  if (a.upazila) u.set('upazila', String(a.upazila));
  if (a.district) u.set('district', String(a.district));
  if (a.division) u.set('division', String(a.division));
  return u;
}

/** Seasonal alerts for an area (country-wide ones too). */
export function AgroAlerts({ area, compact = false }: { area: AreaValue; compact?: boolean }) {
  const [mine, setMine] = useState<AgroAlert[] | null>(null);
  const [other, setOther] = useState<AgroAlert[]>([]);
  const [showOther, setShowOther] = useState(false);
  useEffect(() => {
    setMine(null);
    setShowOther(false);
    const get = (q: string) =>
      fetch(`/api/agro/alerts?${q}`)
        .then((r) => (r.ok ? r.json() : []))
        .then((d) => (Array.isArray(d) ? (d as AgroAlert[]) : []))
        .catch(() => [] as AgroAlert[]);
    get(areaQuery(area).toString()).then(async (m) => {
      setMine(m);
      // none for this area: tell the visitor, and keep the other areas' alerts one tap away
      if (!m.length && !compact) {
        const all = await get('all=1');
        setOther(all);
      } else setOther([]);
    });
  }, [area, compact]);
  if (mine === null) return null;
  const rows = showOther ? other : mine;
  if (!rows.length && !other.length) {
    return compact ? null : (
      <p className="rounded-2xl border border-dashed border-line px-4 py-3 text-sm text-ink-soft" data-testid="agro-alerts-none">
        🌦️ মৌসুমি সতর্কবার্তা: এখন কোনো সতর্কবার্তা নেই।
      </p>
    );
  }
  return (
    <div className="space-y-2" data-testid="agro-alerts">
      {!mine.length && !showOther && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-line px-4 py-3 text-sm text-ink-soft" data-testid="agro-alerts-none">
          <span>🌦️ আপনার এলাকায় এখন কোনো মৌসুমি সতর্কবার্তা নেই।</span>
          <button type="button" onClick={() => setShowOther(true)} className="font-bold text-brand underline underline-offset-2" data-testid="agro-alerts-other">
            অন্য এলাকার {other.length}টি সতর্কবার্তা দেখুন
          </button>
        </div>
      )}
      {rows.slice(0, compact ? 2 : 6).map((a) => (
        <div key={a.id} className={`flex items-start gap-3 rounded-2xl border p-3 ${SEV[a.severity]}`}>
          <span className="text-2xl" aria-hidden>
            {alertEmoji(a.kind)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wide text-ink-soft">
              মৌসুমি সতর্কবার্তা · {a.kind} · {a.area_label}
            </p>
            <p className="break-words font-bold text-ink">{a.title}</p>
            {!compact && a.body && <p className="mt-0.5 whitespace-pre-line break-words text-sm text-ink">{a.body}</p>}
            {a.ends_at && <p className="mt-0.5 text-[11px] text-ink-soft">চলবে {new Date(a.ends_at).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long' })} পর্যন্ত</p>}
          </div>
        </div>
      ))}
    </div>
  );
}

/** A question as a compact card. */
export function QuestionCard({ q, href }: { q: Question; href: string }) {
  return (
    <Link href={href} className="group flex min-w-0 gap-3 rounded-2xl border border-line bg-surface p-3.5 transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md" data-testid="qa-card">
      {q.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={q.image} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
      ) : (
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-2xl" aria-hidden>
          {topicEmoji(q.topic)}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 break-words text-sm font-bold text-ink group-hover:text-brand">{q.title}</span>
        <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-soft">
          <span className="rounded-full bg-overlay px-2 py-0.5 font-semibold">
            {topicEmoji(q.topic)} {q.topic}
            {q.crop ? ` · ${q.crop}` : ''}
          </span>
          {q.expert_answered ? (
            <span className="rounded-full bg-emerald-600 px-2 py-0.5 font-bold text-white">✓ পরামর্শদাতার উত্তর</span>
          ) : q.answers ? (
            <span className="rounded-full bg-sky-500/15 px-2 py-0.5 font-bold text-sky-500">{bnNum(q.answers)}টি উত্তর</span>
          ) : (
            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-bold text-amber-500">উত্তরের অপেক্ষায়</span>
          )}
        </span>
        <span className="mt-1.5 flex items-center gap-1.5 text-[11px] text-ink-soft">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white" aria-hidden>
            {(q.asker ?? 'স').charAt(0)}
          </span>
          <b className="truncate text-ink">{q.asker ?? 'সদস্য'}</b>
          <span className="truncate">
            · {q.area_label} · {timeAgoBn(q.created_at)}
          </span>
        </span>
      </span>
    </Link>
  );
}

/** The হাব options (কৃষি পরামর্শ, যন্ত্র ভাড়া … plus any the admin added): a grid of tiles, or a column on the right of the page. */
export function AgroTiles({ vertical = false }: { vertical?: boolean }) {
  const [extra, setExtra] = useState<HubOption[]>([]);
  useEffect(() => {
    fetch('/api/agro/hub-options')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setExtra(Array.isArray(d) ? d : []))
      .catch(() => setExtra([]));
  }, []);
  const all = [...AGRO_TILES, ...extra.map((o) => ({ href: o.href, emoji: o.emoji, title: o.title, text: o.text }))];
  return (
    <nav
      className={vertical ? 'flex flex-col gap-2.5' : 'grid grid-cols-2 gap-2.5 sm:grid-cols-3'}
      aria-label="এগ্রো হাবের সেবা"
      data-testid={vertical ? 'agro-tiles-side' : 'agro-tiles'}
    >
      {all.map((t) => (
        <Link key={t.href} href={t.href} className="group flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition hover:-translate-y-0.5 hover:border-emerald-500/50">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-2xl" aria-hidden>
            {t.emoji}
          </span>
          <span className="min-w-0 flex-1">
            <span className={`block text-sm font-bold text-ink group-hover:text-emerald-500 ${vertical ? '' : 'truncate'}`}>{t.title}</span>
            <span className={`block text-[11px] text-ink-soft ${vertical ? '' : 'truncate'}`}>{t.text}</span>
          </span>
          {vertical && (
            <span className="text-lg text-ink-soft transition group-hover:translate-x-0.5" aria-hidden>
              ›
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

/** /agro: alerts, the feature tiles, today's crop prices and the latest farm questions. */
export default function AgroHubTop({ area, areaName }: { area: AreaValue; areaName: string }) {
  const [qs, setQs] = useState<Question[] | null>(null);
  useEffect(() => {
    const u = areaQuery(area);
    u.delete('division');
    u.set('limit', '4');
    fetch(`/api/agro/questions?${u}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setQs(d?.rows ?? []))
      .catch(() => setQs([]));
  }, [area]);

  return (
    <div className="mt-5 space-y-5">
      <AgroAlerts area={area} />

      {/* phones and tablets: a row of tiles; wide screens show them as a column on the right of the page */}
      <div className="lg:hidden">
        <AgroTiles />
      </div>

      <CropPriceBoard area={area} areaName={areaName} />

      <section className="rounded-3xl border border-line bg-surface/70 p-4 sm:p-5" data-testid="agro-qa-box">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-ink sm:text-xl">🧑‍🌾 কৃষি পরামর্শ</h2>
            <p className="mt-0.5 text-xs text-ink-soft">ফসলের রোগ-পোকা, সার, গবাদিপশু — ছবিসহ প্রশ্ন করুন, পরামর্শদাতা ও অভিজ্ঞ কৃষকরা উত্তর দেবেন।</p>
          </div>
          <div className="flex gap-2">
            <Link href="/agro/qa?ask=1" className="inline-flex min-h-10 items-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-700">
              ＋ প্রশ্ন করুন
            </Link>
            <Link href="/agro/qa" className="inline-flex min-h-10 items-center rounded-xl border border-line-strong px-4 text-sm font-bold text-ink hover:bg-overlay">
              সব প্রশ্ন
            </Link>
          </div>
        </div>
        <div className="mt-4">
          {qs === null ? (
            <div className="grid gap-2.5 md:grid-cols-2">
              {[0, 1].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-2xl bg-overlay" />
              ))}
            </div>
          ) : qs.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line p-5 text-center text-sm text-ink-soft">এখনো কোনো প্রশ্ন নেই — প্রথম প্রশ্নটা আপনিই করুন।</p>
          ) : (
            <div className="grid gap-2.5 md:grid-cols-2">
              {qs.map((q) => (
                <QuestionCard key={q.id} q={q} href={`/agro/qa?q=${q.id}`} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
