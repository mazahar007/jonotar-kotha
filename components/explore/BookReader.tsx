'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { KINDS, PLACE, mapLink, whereOf, type Place, DISTRICT } from '@/lib/explore/data';
import { MONTHS_SHORT, busTrip, nearby, seasonOf, seasonWhy, type TripPrefs } from '@/lib/explore/plan';
import { readArticle, type Article } from '@/lib/explore/wiki';
import { NOTICE } from '@/lib/explore/guide';
import { bnNum } from '@/lib/time';
import { shareText } from './useTrip';

const money = (n: number) => `৳${bnNum(n.toLocaleString('en-IN'))}`;

/** The open book: our short note, the live Wikipedia article with its credits, months, bus fare and nearby books. */
export default function BookReader({
  id,
  prefs,
  saved,
  onSave,
  onClose,
  onOpen,
  goLabel = 'এই বই খুলুন',
}: {
  id: string;
  prefs: TripPrefs;
  saved: boolean;
  onSave(id: string): void;
  onClose(): void;
  /** open another book (nearby list) */
  onOpen(id: string): void;
  goLabel?: string;
}) {
  const p: Place = PLACE[id];
  const [art, setArt] = useState<Article | null | 'loading' | 'error'>('loading');
  const [tryNo, setTryNo] = useState(0);
  const [all, setAll] = useState(false);
  const [msg, setMsg] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const c = new AbortController();
    setArt('loading');
    setAll(false);
    box.current?.scrollTo(0, 0);
    const slow = setTimeout(() => c.abort(), 12000);
    readArticle(p, c.signal)
      .then((a) => setArt(a))
      .catch(() => setArt((s) => (s === 'loading' ? 'error' : s)));
    return () => {
      clearTimeout(slow);
      c.abort();
    };
  }, [p, tryNo]);

  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    const over = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeRef.current();
      }
      if (e.key === 'Tab' && box.current) {
        // keep Tab inside the dialog
        const f = [...box.current.parentElement!.querySelectorAll<HTMLElement>('a[href],button:not([disabled])')];
        const [a, z] = [f[0], f[f.length - 1]];
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault();
          z?.focus();
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault();
          a?.focus();
        }
      }
    };
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('keydown', key, true);
      document.body.style.overflow = over;
      back?.focus?.();
    };
  }, []);

  const k = KINDS[p.kind];
  const from = DISTRICT[prefs.from];
  const trip = busTrip(from, { lat: p.lat, lng: p.lng });
  const a = art && typeof art === 'object' ? art : null;
  const shown = a ? (all ? a.sections : a.sections.slice(0, 2)) : [];
  const share = async () => {
    const r = await shareText(p.name, `${p.name}, ${whereOf(p)}। ${p.about}`, `${location.origin}/travel/explore?book=${p.id}`);
    if (r !== 'shared') setMsg(r === 'copied' ? 'লিংক কপি হয়েছে' : 'কপি করা গেল না');
    setTimeout(() => setMsg(''), 2500);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/55 backdrop-blur-[2px] sm:items-center sm:p-6" onClick={(e) => e.target === e.currentTarget && onClose()} data-testid="book-reader">
      <div role="dialog" aria-modal="true" aria-label={p.name} className="relative flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-line-strong bg-cream text-ink shadow-2xl sm:max-h-[88dvh] sm:rounded-3xl">
        <div className="h-2 shrink-0" style={{ background: `linear-gradient(90deg, ${k.color}, #8b5cf6)` }} />
        <button ref={closeBtn} type="button" onClick={onClose} aria-label="বই বন্ধ করুন" className="absolute right-3 top-5 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-xl text-ink">
          ✕
        </button>
        <div ref={box} className="overflow-y-auto overscroll-contain px-5 pb-6 pt-5 sm:px-8">
          <p className="pr-14 text-sm font-semibold text-ink-soft">
            {k.emoji} {k.name} · {whereOf(p)}
          </p>
          <h2 className="mt-1 pr-14 text-2xl font-extrabold leading-snug sm:text-3xl">{p.name}</h2>
          <p className="mt-3 text-base leading-relaxed">{p.about}</p>

          {NOTICE[p.id] && (
            <p role="note" className="mt-3 rounded-2xl px-4 py-3 text-sm font-semibold leading-relaxed" style={NOTICE[p.id].level === 'info' ? { background: 'var(--overlay-strong)' } : { background: 'var(--chip-amber-bg)', color: 'var(--chip-amber-tx)' }}>
              {NOTICE[p.id].level === 'closed' && <strong>এখন বন্ধ। </strong>}
              {NOTICE[p.id].text} <a href={NOTICE[p.id].src.url} target="_blank" rel="noreferrer" className="underline">{NOTICE[p.id].src.t}</a>
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => onSave(p.id)} aria-pressed={saved} className={`min-h-11 rounded-full px-4 text-sm font-bold ${saved ? 'btn-gradient' : 'border border-line bg-surface'}`}>
              {saved ? '✓ আমার তালিকায় আছে' : '＋ আমার তালিকায় রাখুন'}
            </button>
            <a href={mapLink(p)} target="_blank" rel="noreferrer" className="flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-bold">
              🗺️ ম্যাপে দেখুন
            </a>
            <button type="button" onClick={share} className="min-h-11 rounded-full border border-line bg-surface px-4 text-sm font-bold">
              🔗 শেয়ার
            </button>
            <span role="status" className="self-center text-sm text-teal-glow">{msg}</span>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <section className="rounded-2xl border border-line bg-surface p-4">
              <h3 className="text-sm font-extrabold">কোন মাসে যাবেন</h3>
              <ul className="mt-2 grid grid-cols-6 gap-1 text-center text-[11px] font-semibold">
                {MONTHS_SHORT.map((m, i) => {
                  const s = seasonOf(p, i + 1);
                  return (
                    <li key={m} className="rounded-lg py-1.5" style={s === 'ok' ? { background: 'var(--overlay-strong)' } : { background: s === 'best' ? 'var(--chip-teal-bg)' : 'var(--chip-amber-bg)', color: s === 'best' ? 'var(--chip-teal-tx)' : 'var(--chip-amber-tx)' }}>
                      {m}
                      <span className="sr-only">{s === 'best' ? ' ভালো' : s === 'avoid' ? ' এড়ান' : ''}</span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-xs text-ink-soft">{seasonWhy(p)}। সবুজ মানে ভালো সময়{p.kind === 'sea' || p.kind === 'island' || p.kind === 'hill' ? ', কমলা মানে এড়ানো ভালো' : ''}। এটা সাধারণ নিয়ম।</p>
            </section>
            <section className="rounded-2xl border border-line bg-surface p-4">
              <h3 className="text-sm font-extrabold">{from.name} থেকে বাসে</h3>
              <p className="mt-2 text-lg font-extrabold text-teal-glow">
                {trip.km < 8 ? 'শহরের কাছেই' : `${money(trip.low)} থেকে ${money(trip.high)}`}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                জনপ্রতি এক দিকে, সড়কে আনুমানিক {bnNum(trip.km)} কিমি ধরে সরকারি নন-এসি হারে হিসাব। টোল, ফেরি, নৌকা আর লোকাল ভাড়া ধরা নেই।
                {p.approx && ' জায়গাটার দূরত্ব কাছের শহর থেকে ধরা।'}
              </p>
            </section>
          </div>

          <section className="mt-6" aria-live="polite">
            {art === 'loading' && <p className="animate-pulse rounded-2xl bg-overlay p-5 text-sm text-ink-soft">উইকিপিডিয়া থেকে পাতা আনা হচ্ছে…</p>}
            {art === 'error' && (
              <div className="rounded-2xl bg-overlay p-5 text-sm">
                <p>এখন উইকিপিডিয়ার পাতা আনা গেল না। ওপরের তথ্যগুলো তবু কাজে লাগবে।</p>
                <button type="button" onClick={() => setTryNo((n) => n + 1)} className="mt-3 min-h-11 rounded-full border border-line px-4 font-bold">
                  আবার চেষ্টা করুন
                </button>
              </div>
            )}
            {art === null && <p className="rounded-2xl bg-overlay p-5 text-sm">এই জায়গা নিয়ে বাংলা উইকিপিডিয়ায় মিলে যাওয়া লেখা পাওয়া যায়নি।</p>}
            {a && (
              <article data-testid="wiki-article">
                {a.photo && (
                  <figure>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={a.photo.src} alt={p.name} className="max-h-80 w-full rounded-2xl object-cover" loading="lazy" />
                    <figcaption className="mt-1.5 text-xs text-ink-soft">
                      ছবি: {a.photo.artist},{' '}
                      <a href={a.photo.page} target="_blank" rel="noreferrer" className="underline">
                        {a.photo.licence}
                      </a>
                    </figcaption>
                  </figure>
                )}
                {shown.map((s, i) => (
                  <div key={i} className="mt-4">
                    {s.heading && <h3 className="text-lg font-extrabold">{s.heading}</h3>}
                    {s.text.split('\n').map((t, j) => (
                      <p key={j} className="mt-2 text-[15px] leading-[1.85]">
                        {t}
                      </p>
                    ))}
                  </div>
                ))}
                {a.sections.length > 2 && (
                  <button type="button" onClick={() => setAll(!all)} className="mt-4 min-h-11 rounded-full border border-line bg-surface px-5 text-sm font-bold">
                    {all ? 'কম দেখান' : `বাকি ${bnNum(a.sections.length - 2)}টি অংশ পড়ুন`}
                  </button>
                )}
                <p className="mt-4 text-xs text-ink-soft">
                  লেখা:{' '}
                  <a href={a.url} target="_blank" rel="noreferrer" className="underline">
                    বাংলা উইকিপিডিয়া, “{a.title}”
                  </a>
                  , লাইসেন্স{' '}
                  <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.bn" target="_blank" rel="noreferrer" className="underline">
                    CC BY-SA 4.0
                  </a>
                  । যে কেউ সম্পাদনা করতে পারেন, তাই জরুরি তথ্য মিলিয়ে নিন।
                </p>
              </article>
            )}
          </section>

          <section className="mt-6">
            <h3 className="text-base font-extrabold">কাছাকাছি আর যা আছে</h3>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {nearby(p, 4).map((n) => (
                <li key={n.p.id}>
                  <button type="button" onClick={() => onOpen(n.p.id)} title={goLabel} className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2 text-left hover:bg-overlay">
                    <span className="h-9 w-2 shrink-0 rounded" style={{ background: KINDS[n.p.kind].color }} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold">{n.p.name}</span>
                      <span className="block text-xs text-ink-soft">
                        {whereOf(n.p)} · আনুমানিক {bnNum(n.km)} কিমি
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <nav className="mt-6 flex flex-wrap gap-2 text-sm font-bold" aria-label="কাজের লিংক">
            <Link href="/travel/tours" className="flex min-h-11 items-center rounded-full bg-overlay px-4">🚌 ট্যুর সেবা</Link>
            <Link href="/health" className="flex min-h-11 items-center rounded-full bg-overlay px-4">🏥 হাসপাতাল ও ফার্মেসি</Link>
            <Link href="/sos" className="flex min-h-11 items-center rounded-full bg-overlay px-4">🆘 SOS</Link>
          </nav>
        </div>
      </div>
    </div>
  );
}
