'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { bnNum, timeAgoBn } from '@/lib/time';
import { COUNTRY_STEP, getCountry } from '@/lib/weather/api';
import { DISTRICT, DISTRICTS, districtPlace } from '@/lib/weather/places';
import { clock, dayName } from '@/lib/weather/time';
import { deg, n0, n1, sky } from '@/lib/weather/words';
import type { Country, OfficialAlert, Place } from '@/lib/weather/types';
import { Block, Bone, Fail, Seg, useSeen } from './ui';

type Layer = 'r' | 't' | 'g';
const LAYERS: { v: Layer; t: string }[] = [
  { v: 'r', t: 'বৃষ্টি' },
  { v: 't', t: 'তাপমাত্রা' },
  { v: 'g', t: 'দমকা হাওয়া' },
];
const mix = (c: string, p: number) => (p <= 0 ? 'var(--wx-base)' : `color-mix(in srgb, var(${c}) ${p}%, var(--wx-base))`);

/** প্রতি স্তরের ধাপ: এর চেয়ে কম হলে এই রং। তাপমাত্রা মাঝখানে নিরপেক্ষ, দুই দিকে ঠান্ডা ও গরম। */
const SCALE: Record<Layer, { below: number; fill: string; label: string }[]> = {
  r: [
    { below: 0.2, fill: mix('--wx-rain', 0), label: 'নেই' },
    { below: 2, fill: mix('--wx-rain', 22), label: '২ এর কম' },
    { below: 8, fill: mix('--wx-rain', 42), label: '২–৮' },
    { below: 20, fill: mix('--wx-rain', 66), label: '৮–২০' },
    { below: 1e9, fill: mix('--wx-rain', 100), label: '২০+ মিমি' },
  ],
  t: [
    { below: 10, fill: mix('--wx-cold', 90), label: '১০° এর কম' },
    { below: 15, fill: mix('--wx-cold', 58), label: '১০–১৫' },
    { below: 20, fill: mix('--wx-cold', 28), label: '১৫–২০' },
    { below: 26, fill: mix('--wx-cold', 0), label: '২০–২৬' },
    { below: 31, fill: mix('--wx-hot', 28), label: '২৬–৩১' },
    { below: 36, fill: mix('--wx-hot', 58), label: '৩১–৩৬' },
    { below: 1e9, fill: mix('--wx-hot', 92), label: '৩৬°+' },
  ],
  g: [
    { below: 20, fill: mix('--wx-wind', 0), label: '২০ এর কম' },
    { below: 35, fill: mix('--wx-wind', 28), label: '২০–৩৫' },
    { below: 50, fill: mix('--wx-wind', 55), label: '৩৫–৫০' },
    { below: 1e9, fill: mix('--wx-wind', 95), label: '৫০+ কিমি/ঘণ্টা' },
  ],
};
const PATHS = DISTRICTS.map((d) => ({
  id: d.id,
  name: d.name,
  d: d.rings
    .map((r) => {
      let s = '';
      for (let i = 0; i < r.length; i += 2) s += `${i ? 'L' : 'M'}${r[i]} ${r[i + 1]}`;
      return `${s}Z`;
    })
    .join(''),
}));
const show = (l: Layer, v: number | null) => (l === 'r' ? n1(v, ' মিমি') : l === 't' ? deg(v) : n0(v, ' কিমি/ঘণ্টা'));

export default function CountryMap({ place, live, now, pick }: { place: Place; live: OfficialAlert[]; now: number; pick: (p: Place) => void }) {
  const [ref, seen] = useSeen<HTMLDivElement>();
  const [c, setC] = useState<Country | null>(null);
  const [old, setOld] = useState(false);
  const [bad, setBad] = useState(false);
  const [layer, setLayer] = useState<Layer>('r');
  const chosen = useRef(false);
  const [step, setStep] = useState(0);
  const [play, setPlay] = useState(false);
  const [sel, setSel] = useState(place.d);
  const [table, setTable] = useState(false);
  useEffect(() => setSel(place.d), [place.d]);

  const load = useCallback(() => {
    setBad(false);
    getCountry()
      .then((r) => {
        setC(r.data);
        setOld(r.old);
        // সামনে কোথাও বৃষ্টি না থাকলে ফাঁকা মানচিত্র নয়, তাপমাত্রা দিয়ে শুরু
        if (!chosen.current) setLayer(Object.values(r.data.rows).some((x) => x.r.slice(0, 9).some((v) => (v ?? 0) >= 0.5)) ? 'r' : 't');
        // জমা কপি একটু আগের হলে এখনকার ধাপ থেকে শুরু
        setStep(Math.max(0, Math.min(r.data.steps - 1, Math.floor((Date.now() - r.data.t0) / COUNTRY_STEP))));
      })
      .catch(() => setBad(true));
  }, []);
  useEffect(() => {
    if (seen) load();
  }, [seen, load]);
  useEffect(() => {
    if (!play || !c) return;
    const id = setInterval(() => setStep((s) => (s + 1) % c.steps), 900);
    return () => clearInterval(id);
  }, [play, c]);

  const warned = useMemo(() => new Set(live.flatMap((a) => a.districts ?? [])), [live]);
  const at = c ? c.t0 + step * COUNTRY_STEP : 0;
  const val = (id: string) => c?.rows[id]?.[layer][step] ?? null;
  const fill = (v: number | null) => (v == null ? 'var(--overlay-strong)' : SCALE[layer].find((s) => v < s.below)!.fill);
  const ranked = c
    ? DISTRICTS.map((d) => ({ id: d.id, name: d.name, v: val(d.id) }))
        .filter((x): x is { id: string; name: string; v: number } => x.v != null)
        .sort((a, b) => b.v - a.v)
    : [];
  const s = c?.rows[sel];
  const headTop = layer === 'r' ? 'সবচেয়ে বেশি বৃষ্টি' : layer === 't' ? 'সবচেয়ে গরম' : 'সবচেয়ে জোরে দমকা';

  return (
    <div ref={ref}>
      <Block id="map" icon="🗺️" title="সারা দেশের মানচিত্র" note="৬৪ জেলার আগামী তিন দিন। নিচের দাগ টেনে সময় বদলান, জেলায় চাপ দিলে তার হিসাব দেখাবে।" right={<Seg label="মানচিত্রে কী দেখাবে" value={layer} options={LAYERS} onChange={(v) => ((chosen.current = true), setLayer(v))} />}>
        {bad ? (
          <Fail text="সারা দেশের তথ্য এখন আনা যাচ্ছে না। কিছুক্ষণ পর আবার চেষ্টা করুন।" onRetry={load} />
        ) : !c ? (
          <Bone className="h-96" />
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <div className="min-w-0">
              <svg viewBox="20 20 690 985" className="wx-map mx-auto block max-h-[70vh] w-full max-w-[520px]" role="group" aria-label={`বাংলাদেশের জেলার মানচিত্র, ${dayName(at, now)} ${clock(at)}`} data-testid="wx-bdmap">
                {PATHS.map((p) => (
                  <path key={p.id} d={p.d} fill={fill(val(p.id))} data-on={p.id === sel ? 1 : 0} data-id={p.id} tabIndex={-1} role="button" aria-label={`${p.name}: ${show(layer, val(p.id))}`} onClick={() => setSel(p.id)}>
                    <title>{`${p.name}: ${show(layer, val(p.id))}`}</title>
                  </path>
                ))}
                <path d={PATHS.find((p) => p.id === sel)?.d} className="wx-on" />
                {PATHS.filter((p) => warned.has(p.id)).map((p) => (
                  <path key={p.id} d={p.d} className="wx-warned" />
                ))}
              </svg>
            </div>
            <div className="flex min-w-0 flex-col gap-4">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-lg font-bold text-ink" aria-live={play ? 'off' : 'polite'} data-testid="wx-maptime">
                    {dayName(at, now)} {clock(at)} থেকে {clock(at + COUNTRY_STEP)}
                  </p>
                  <button type="button" onClick={() => setPlay(!play)} aria-pressed={play} className="min-h-11 shrink-0 rounded-xl border border-line-strong px-4 text-sm font-bold text-ink transition hover:bg-overlay" data-testid="wx-play">
                    {play ? '⏸ থামান' : '▶ চালান'}
                  </button>
                </div>
                <input type="range" className="wx-range" min={0} max={c.steps - 1} value={step} onChange={(e) => (setPlay(false), setStep(Number(e.target.value)))} aria-label="সময়" aria-valuetext={`${dayName(at, now)} ${clock(at)}`} />
                <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-ink-soft" aria-label="রঙের মানে">
                  {SCALE[layer].map((x) => (
                    <li key={x.label} className="inline-flex items-center gap-1.5">
                      <i className="h-3.5 w-3.5 rounded border border-line" style={{ background: x.fill }} />
                      {x.label}
                    </li>
                  ))}
                  {warned.size > 0 && (
                    <li className="inline-flex items-center gap-1.5">
                      <i className="h-3.5 w-3.5 rounded border-2 border-dashed border-red-500" />
                      সরকারি সতর্কতার এলাকা
                    </li>
                  )}
                </ul>
              </div>
              {s && (
                <div className="rounded-2xl border border-line bg-overlay p-4" data-testid="wx-sel">
                  <p className="text-lg font-bold text-ink">
                    {DISTRICT[sel].name} <span aria-hidden>{sky(s.c[step], true).icon}</span>
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                    {sky(s.c[step], true).text}, {deg(s.t[step])}, ৩ ঘণ্টায় বৃষ্টি {n1(s.r[step], ' মিমি')}, দমকা {n0(s.g[step], ' কিমি/ঘণ্টা')}
                  </p>
                  {sel !== place.d && (
                    <button
                      type="button"
                      onClick={() => {
                        pick(districtPlace(DISTRICT[sel]));
                        document.getElementById('now')?.scrollIntoView({ block: 'start' });
                      }}
                      className="mt-3 min-h-11 rounded-xl bg-[#2563eb] px-4 text-sm font-bold text-white"
                      data-testid="wx-goto"
                    >
                      {DISTRICT[sel].name} এর পুরো আবহাওয়া
                    </button>
                  )}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <Top head={headTop} rows={layer === 'r' && !(ranked[0]?.v >= 0.2) ? [] : ranked.slice(0, 5)} layer={layer} onPick={setSel} none="এ সময় কোথাও বৃষ্টি নেই" />
                {layer === 't' && <Top head="সবচেয়ে ঠান্ডা" rows={ranked.slice(-5).reverse()} layer={layer} onPick={setSel} none="" />}
              </div>
              <button type="button" aria-expanded={table} onClick={() => setTable(!table)} className="min-h-11 self-start text-sm font-bold text-brand" data-testid="wx-table">
                {table ? 'তালিকা লুকান' : '৬৪ জেলার তালিকা দেখুন'}
              </button>
              <p className="text-xs text-ink-soft">
                {old ? 'নতুন তথ্য আনা যায়নি, এটা আগের। ' : ''}হিসাব নেওয়া হয়েছে {timeAgoBn(new Date(c.at).toISOString(), now)}। উৎস: Open-Meteo।
              </p>
            </div>
            {table && (
              <div className="max-h-96 overflow-auto rounded-2xl border border-line lg:col-span-2">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-surface2 text-xs text-ink-soft">
                    <tr>
                      {['জেলা', 'তাপমাত্রা', 'বৃষ্টি', 'দমকা'].map((h) => (
                        <th key={h} className="px-3 py-2 font-bold">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {ranked.map((r) => (
                      <tr key={r.id} className="border-t border-line text-ink">
                        <th scope="row" className="px-3 py-2 font-bold">
                          {r.name}
                        </th>
                        <td className="px-3 py-2">{deg(c.rows[r.id].t[step])}</td>
                        <td className="px-3 py-2">{n1(c.rows[r.id].r[step], ' মিমি')}</td>
                        <td className="px-3 py-2">{n0(c.rows[r.id].g[step], ' কিমি')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Block>
    </div>
  );
}

function Top({ head, rows, layer, onPick, none }: { head: string; rows: { id: string; name: string; v: number }[]; layer: Layer; onPick: (id: string) => void; none: string }) {
  return (
    <div className={layer === 't' ? '' : 'col-span-2'}>
      <p className="font-bold text-ink-soft">{head}</p>
      {rows.length ? (
        <ol className="mt-1">
          {rows.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => onPick(r.id)} className="flex min-h-10 w-full items-center justify-between gap-2 border-b border-line text-left text-ink hover:text-brand">
                <span className="truncate">{r.name}</span>
                <b>{show(layer, r.v)}</b>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-2 text-ink">{none}</p>
      )}
    </div>
  );
}
