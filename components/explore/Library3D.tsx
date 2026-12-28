'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { DISTRICT, DISTRICTS, DIVISIONS, KINDS, PLACES, whereOf } from '@/lib/explore/data';
import { MONTHS, MONTHS_SHORT } from '@/lib/explore/plan';
import type { Listing } from '@/lib/listings-types';
import type { Library, MemberBook } from './engine';

/** District id of a member's listing, by its Bangla district name (spelling variants folded). */
const fold = (s: string) => s.normalize('NFC').replace(/[়\s]/g, '').replace(/ী/g, 'ি').replace(/ণ/g, 'ন').replace(/ঁ/g, '');
const BY_NAME: Record<string, string> = Object.fromEntries(DISTRICTS.map((d) => [fold(d.name), d.id]));

/** Full-screen walkable library. Loads three.js only when opened. */
export default function Library3D({
  month,
  onMonth,
  onBook,
  onMember,
  onExit,
  onFail,
  reading,
  target,
}: {
  month: number;
  onMonth(m: number): void;
  onBook(id: string): void;
  /** a member-posted place was opened */
  onMember(l: Listing): void;
  onExit(): void;
  onFail(): void;
  /** a book is open on top: the 3D scene rests */
  reading: boolean;
  /** walk to this book (n changes to repeat) */
  target: { id: string; n: number } | null;
}) {
  const cv = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const lib = useRef<Library | null>(null);
  const [ready, setReady] = useState(false);
  const [where, setWhere] = useState('');
  const [tip, setTip] = useState<{ t: string; x: number; y: number } | null>(null);
  const [panel, setPanel] = useState<'' | 'catalogue' | 'month' | 'help'>('');
  const [q, setQ] = useState('');
  const [say, setSay] = useState('');
  const [touch, setTouch] = useState(false);
  const cb = useRef({ onBook, onMember, onFail });
  cb.current = { onBook, onMember, onFail };
  const first = useRef(target);

  useEffect(() => {
    let dead = false;
    const coarse = matchMedia('(pointer: coarse)').matches;
    setTouch(coarse);
    const over = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.dataset.immersive = '1';
    (async () => {
      const members: Record<string, Listing> = {};
      const extra: MemberBook[] = [];
      // places our own members posted join the shelves of their district
      const got = await Promise.race([
        fetch('/api/listings?kind=travel&limit=60').then((r) => (r.ok ? r.json() : null)).catch(() => null),
        new Promise<null>((r) => setTimeout(() => r(null), 3000)),
      ]);
      for (const l of ((got as { rows?: Listing[] } | null)?.rows ?? []) as Listing[]) {
        // area_label is "ইউনিয়ন, উপজেলা, জেলা"
        const d = BY_NAME[fold(l.area_label.split(',').pop() ?? '')];
        if (!d) continue;
        members[`m-${l.id}`] = l;
        extra.push({ id: `m-${l.id}`, name: l.title, district: d });
      }
      if (dead || !cv.current) return;
      try {
        const { createLibrary } = await import('./engine');
        if (dead || !cv.current) return;
        const L = await createLibrary(cv.current, {
          dark: document.documentElement.classList.contains('dark'),
          lite: coarse || innerWidth < 800,
          still: matchMedia('(prefers-reduced-motion: reduce)').matches,
          month,
          extra,
          onBook: (id) => (members[id] ? cb.current.onMember(members[id]) : cb.current.onBook(id)),
          onHover: (t, x, y) => setTip(t ? { t, x, y: y - (cv.current?.getBoundingClientRect().top ?? 0) } : null),
          onWhere: setWhere,
          onTiger: () => {
            setSay('হালুম! আমি সুন্দরবনের বইটা খুঁজছি, খুলনার ঘরে আছে।');
            setTimeout(() => setSay(''), 4200);
          },
          onLost: () => cb.current.onFail(),
        });
        if (dead) return L.dispose();
        lib.current = L;
        setReady(true);
        if (first.current) L.goToBook(first.current.id);
      } catch (e) {
        console.error('3D library failed:', e);
        if (!dead) cb.current.onFail();
      }
    })();
    root.current?.focus();
    return () => {
      dead = true;
      lib.current?.dispose();
      lib.current = null;
      document.body.style.overflow = over;
      delete document.documentElement.dataset.immersive;
    };
    // built once; month and target changes go through the effects below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => lib.current?.setMonth(month), [month, ready]);
  const wasReading = useRef(false);
  useEffect(() => {
    if (wasReading.current && !reading) {
      lib.current?.closeBook();
      root.current?.focus();
    }
    wasReading.current = reading;
  }, [reading]);
  useEffect(() => {
    if (target && ready && target !== first.current) {
      lib.current?.closeBook();
      lib.current?.goToBook(target.id, true);
    }
  }, [target, ready]);

  const found = useMemo(() => {
    const s = q.trim().toLowerCase();
    return PLACES.filter((p) => !s || `${p.name} ${whereOf(p)} ${KINDS[p.kind].name}`.toLowerCase().includes(s));
  }, [q]);
  const go = (f: (l: Library) => void) => {
    setPanel('');
    if (lib.current) f(lib.current);
  };
  const btn = 'flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface/90 px-4 text-sm font-bold text-ink backdrop-blur';

  return (
    <div
      ref={root}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="থ্রিডি পাঠাগার"
      className="fixed inset-x-0 bottom-0 top-[var(--clock-h)] z-[70] bg-cream text-ink outline-none"
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || reading) return;
        if (panel) setPanel('');
        else onExit();
      }}
      data-testid="library-3d"
      data-ready={ready}
    >
      <canvas ref={cv} className="absolute inset-0 h-full w-full touch-none select-none" aria-label="থ্রিডি পাঠাগারের দৃশ্য। কিবোর্ডে বই বাছতে ক্যাটালগ খুলুন।" />
      {!ready && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-cream">
          <span className="text-5xl" aria-hidden>📚</span>
          <p className="text-base font-bold">পাঠাগারের দরজা খুলছে…</p>
          <span className="h-1.5 w-40 overflow-hidden rounded-full bg-overlay-strong"><span className="block h-full w-1/2 animate-pulse rounded-full btn-gradient" /></span>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button type="button" onClick={onExit} className={`pointer-events-auto ${btn}`}>← বের হন</button>
        <p role="status" className="min-w-0 truncate rounded-full border border-line bg-surface/90 px-4 py-2.5 text-center text-xs font-semibold backdrop-blur sm:text-sm">{where || 'মূল কক্ষ'}</p>
        <button type="button" onClick={() => setPanel(panel === 'help' ? '' : 'help')} aria-label="কীভাবে ঘুরবেন" aria-expanded={panel === 'help'} className={`pointer-events-auto justify-center ${btn} !px-0 w-11`}>?</button>
      </div>

      {ready && (
        <div className={`pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap justify-center gap-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ${touch ? 'pl-36' : ''}`}>
          <button type="button" onClick={() => setPanel(panel === 'catalogue' ? '' : 'catalogue')} aria-expanded={panel === 'catalogue'} className="pointer-events-auto btn-gradient min-h-11 rounded-full px-5 text-sm font-bold">🔎 বই খুঁজুন</button>
          <button type="button" onClick={() => setPanel(panel === 'month' ? '' : 'month')} aria-expanded={panel === 'month'} className={`pointer-events-auto ${btn}`}>📅 {MONTHS[month - 1]}</button>
          <button type="button" onClick={() => go((l) => l.goHome())} className={`pointer-events-auto ${btn}`}>🗺️ মানচিত্র</button>
        </div>
      )}
      {ready && touch && <Joystick onMove={(x, y) => lib.current?.setMove(x, y)} />}
      {tip && !reading && (
        <span className="pointer-events-none absolute z-10 max-w-60 rounded-xl border border-line bg-surface px-3 py-1.5 text-sm font-bold shadow-lg" style={{ left: Math.min(tip.x + 14, innerWidth - 230), top: tip.y + 16 }}>
          {tip.t}
        </span>
      )}
      {say && <p role="status" className="absolute left-1/2 top-24 w-[min(88vw,24rem)] -translate-x-1/2 rounded-2xl border border-line bg-surface px-4 py-3 text-center text-sm font-bold shadow-xl">🐯 {say}</p>}

      {panel === 'month' && (
        <div className="absolute inset-x-3 bottom-20 mx-auto max-w-md rounded-2xl border border-line bg-surface p-4 shadow-2xl">
          <p className="text-sm font-bold">কোন মাসে ঘুরবেন?</p>
          <p className="mt-1 text-xs text-ink-soft">সবুজ ফিতা দেওয়া বইগুলো ওই মাসে ভালো। মানচিত্রেও সবুজ জেলা দেখুন।</p>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {MONTHS_SHORT.map((m, i) => (
              <button key={m} type="button" onClick={() => onMonth(i + 1)} aria-pressed={month === i + 1} className={`min-h-11 rounded-xl text-sm font-bold ${month === i + 1 ? 'btn-gradient' : 'bg-overlay'}`}>{m}</button>
            ))}
          </div>
        </div>
      )}
      {panel === 'help' && (
        <div className="absolute inset-x-3 top-20 mx-auto max-w-md rounded-2xl border border-line bg-surface p-5 text-sm leading-relaxed shadow-2xl">
          <p className="text-base font-extrabold">কীভাবে ঘুরবেন</p>
          <ul className="mt-2 space-y-1.5">
            <li><b>চারপাশ দেখুন:</b> স্ক্রিনে টেনে।</li>
            <li><b>হাঁটুন:</b> {touch ? 'বাঁ দিকের গোল চাকতি ঠেলে, অথবা মেঝেতে চাপ দিয়ে।' : 'W A S D বা তীর কি দিয়ে, অথবা মেঝেতে ক্লিক করে।'}</li>
            <li><b>বই খুলুন:</b> বইয়ের গায়ে চাপ দিলেই।</li>
            <li><b>জেলায় যান:</b> মানচিত্রের জেলায় চাপ দিন।</li>
          </ul>
          <button type="button" onClick={() => setPanel('')} className="btn-gradient mt-4 min-h-11 w-full rounded-full font-bold">বুঝেছি</button>
        </div>
      )}
      {panel === 'catalogue' && (
        <div className="absolute inset-x-0 bottom-0 top-16 mx-auto flex max-w-lg flex-col rounded-t-3xl border border-line bg-surface shadow-2xl sm:bottom-20 sm:rounded-3xl">
          <div className="flex items-center gap-2 p-4 pb-2">
            <input autoFocus={!touch} value={q} onChange={(e) => setQ(e.target.value)} placeholder="জায়গা, জেলা বা ধরন লিখুন" aria-label="বই খুঁজুন" className="min-h-11 min-w-0 flex-1 rounded-full border border-line bg-overlay px-4 text-base text-ink" />
            <button type="button" onClick={() => setPanel('')} aria-label="বন্ধ করুন" className="h-11 w-11 shrink-0 rounded-full bg-overlay">✕</button>
          </div>
          {!q && (
            <div className="flex gap-2 overflow-x-auto px-4 pb-2">
              {DIVISIONS.map((d) => (
                <button key={d.id} type="button" onClick={() => go((l) => l.goToDivision(d.id))} className="min-h-10 shrink-0 rounded-full border border-line px-4 text-sm font-bold">{d.name}</button>
              ))}
            </div>
          )}
          <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4">
            {found.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => go((l) => l.goToBook(p.id, true))} className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-overlay">
                  <span className="text-xl" aria-hidden>{KINDS[p.kind].emoji}</span>
                  <span className="min-w-0"><span className="block truncate text-sm font-bold">{p.name}</span><span className="block text-xs text-ink-soft">{DISTRICT[p.d].name}</span></span>
                </button>
              </li>
            ))}
            {!found.length && <li className="p-6 text-center text-sm text-ink-soft">এই নামে কোনো বই নেই।</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

function Joystick({ onMove }: { onMove(x: number, y: number): void }) {
  const [k, setK] = useState({ x: 0, y: 0 });
  const id = useRef<number | null>(null);
  const set = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2);
    let y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    const l = Math.hypot(x, y);
    if (l > 1) [x, y] = [x / l, y / l];
    setK({ x, y });
    onMove(x, -y);
  };
  const end = () => {
    id.current = null;
    setK({ x: 0, y: 0 });
    onMove(0, 0);
  };
  return (
    <div
      className="absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-4 h-28 w-28 touch-none rounded-full border border-line-strong bg-surface/60 backdrop-blur"
      onPointerDown={(e) => {
        id.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        set(e);
      }}
      onPointerMove={(e) => id.current === e.pointerId && set(e)}
      onPointerUp={end}
      onPointerCancel={end}
      aria-hidden
      data-testid="joystick"
    >
      <span className="btn-gradient pointer-events-none absolute left-1/2 top-1/2 h-12 w-12 rounded-full" style={{ transform: `translate(calc(-50% + ${k.x * 32}px), calc(-50% + ${k.y * 32}px))` }} />
    </div>
  );
}
