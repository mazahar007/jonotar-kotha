'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { IconPin, IconStar, IconX } from '@/components/icons';
import { placeOfGps, searchPlaces } from '@/lib/weather/places';
import type { Place } from '@/lib/weather/types';

/** জায়গা বাছা: নাম লিখে, নিজের অবস্থান থেকে, বা তারা দেওয়া জায়গা থেকে */
export default function PlaceBar({ place, favs, guessed, pick, toggleFav }: { place: Place; favs: Place[]; guessed: boolean; pick: (p: Place) => void; toggleFav: (p: Place) => void }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(0);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  const id = useId();
  const found = q.trim() ? searchPlaces(q) : [];
  const isFav = favs.some((f) => f.id === place.id);

  useEffect(() => {
    if (!open) return;
    const off = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', off);
    return () => document.removeEventListener('pointerdown', off);
  }, [open]);

  function choose(p: Place) {
    pick(p);
    setQ('');
    setOpen(false);
    setMsg('');
  }
  function locate() {
    if (!navigator.geolocation) return setMsg('এই ব্রাউজারে অবস্থান জানা যায় না। নাম লিখে খুঁজুন।');
    setBusy(true);
    setMsg('');
    navigator.geolocation.getCurrentPosition(
      (g) => {
        setBusy(false);
        const p = placeOfGps(g.coords.latitude, g.coords.longitude);
        if (p) choose(p);
        else setMsg('আপনি বাংলাদেশের বাইরে আছেন মনে হচ্ছে। জেলা বা উপজেলার নাম লিখে খুঁজুন।');
      },
      () => {
        setBusy(false);
        setMsg('অবস্থান পাওয়া যায়নি। ব্রাউজারে লোকেশনের অনুমতি দিন, বা নাম লিখে খুঁজুন।');
      },
      { timeout: 10000, maximumAge: 10 * 60e3 }
    );
  }

  return (
    <div data-testid="wx-place">
      <div className="flex flex-wrap gap-2">
        <div ref={box} className="relative min-w-0 flex-1 basis-60">
          <input
            type="text"
            role="combobox"
            aria-expanded={open && found.length > 0}
            aria-controls={id}
            aria-activedescendant={open && found[on] ? `${id}-${on}` : undefined}
            aria-autocomplete="list"
            aria-label="জেলা বা উপজেলা খুঁজুন"
            placeholder="জেলা বা উপজেলা খুঁজুন"
            value={q}
            autoComplete="off"
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQ(e.target.value);
              setOn(0);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') (e.preventDefault(), setOn((x) => Math.min(x + 1, found.length - 1)));
              else if (e.key === 'ArrowUp') (e.preventDefault(), setOn((x) => Math.max(x - 1, 0)));
              else if (e.key === 'Enter' && found[on]) (e.preventDefault(), choose(found[on]));
              else if (e.key === 'Escape') setOpen(false);
            }}
            className="input-dark min-h-12 w-full rounded-2xl px-4 text-base"
            data-testid="wx-search"
          />
          {open && q.trim() && (
            <ul id={id} role="listbox" aria-label="পাওয়া জায়গা" className="menu-dropdown absolute left-0 right-0 top-full z-40 mt-1.5 max-h-72 overflow-y-auto rounded-2xl p-1.5 shadow-xl shadow-black/30">
              {found.map((p, i) => (
                <li
                  key={p.id}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={i === on}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => choose(p)}
                  className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl px-3.5 py-2 text-sm ${i === on ? 'bg-brand/15 text-ink' : 'text-ink-soft hover:bg-overlay'}`}
                >
                  <b className="text-ink">{p.name}</b>
                  <span className="truncate">{p.sub}</span>
                </li>
              ))}
              {!found.length && <li className="px-3.5 py-3 text-sm text-ink-soft">এই নামে জেলা বা উপজেলা পাইনি। বানানটা দেখুন, বা কাছের উপজেলা লিখুন।</li>}
            </ul>
          )}
        </div>
        <button type="button" onClick={locate} disabled={busy} className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-line-strong bg-surface px-4 text-sm font-bold text-ink transition hover:bg-overlay disabled:opacity-60" data-testid="wx-gps">
          <IconPin className="h-5 w-5" />
          {busy ? 'খুঁজছি…' : 'আমার অবস্থান'}
        </button>
        <button type="button" aria-pressed={isFav} onClick={() => toggleFav(place)} className={`inline-flex min-h-12 items-center gap-2 rounded-2xl border px-4 text-sm font-bold transition ${isFav ? 'chip-amber' : 'border-line-strong bg-surface text-ink hover:bg-overlay'}`} data-testid="wx-fav">
          <IconStar className="h-5 w-5" />
          {isFav ? 'মনে রাখা আছে' : 'মনে রাখুন'}
        </button>
      </div>
      {msg && (
        <p className="mt-2 text-sm font-semibold text-ink" role="status">
          {msg}
        </p>
      )}
      {guessed && !msg && <p className="mt-2 text-sm text-ink-soft">এখন {place.name} দেখানো হচ্ছে। নিজের জেলা বা উপজেলা বেছে নিলে পরের বার সেটাই খুলবে।</p>}
      {favs.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="মনে রাখা জায়গা">
          {favs.map((f) => (
            <li key={f.id} className={`flex items-center rounded-full border ${f.id === place.id ? 'border-brand bg-brand/10' : 'border-line bg-surface'}`}>
              <button type="button" onClick={() => choose(f)} className="min-h-11 pl-4 pr-1 text-sm font-bold text-ink">
                {f.name}
              </button>
              <button type="button" onClick={() => toggleFav(f)} aria-label={`${f.name} সরান`} className="flex h-11 w-10 items-center justify-center text-ink-soft hover:text-ink">
                <IconX className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
