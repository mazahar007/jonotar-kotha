'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { bnNum } from '@/lib/time';
import { getAgree } from '@/lib/weather/api';
import { clock, dateBn, dayName } from '@/lib/weather/time';
import { deg, n0, n1, sky, uvText } from '@/lib/weather/words';
import type { Agree, Forecast, Place } from '@/lib/weather/types';
import { Block, useSeen } from './ui';

const Days3D = dynamic(() => import('./Days3D'), { ssr: false, loading: () => <div className="wx-days3d" /> });

/** মডেলগুলো কতটা একমত */
function trust(a: Agree | undefined): { word: string; why: string } | null {
  if (!a || a.of < 2 || a.lo == null || a.hi == null) return null;
  const split = Math.min(a.rain, a.of - a.rain);
  const gap = a.hi - a.lo;
  const word = split === 0 && gap <= 2.5 ? 'ভরসা বেশি' : split && gap > 4 ? 'ভরসা কম' : 'ভরসা মাঝারি';
  return { word, why: `${bnNum(a.of)}টি মডেলের ${a.rain === 0 ? 'কোনোটিই বৃষ্টি দেখছে না' : a.rain === a.of ? 'সব কটিই বৃষ্টি দেখছে' : `${bnNum(a.rain)}টি বৃষ্টি দেখছে`}, দিনের সর্বোচ্চ ${deg(a.lo)} থেকে ${deg(a.hi)}` };
}

export default function Days({ f, place }: { f: Forecast; place: Place }) {
  const [open, setOpen] = useState<number | null>(null);
  const [ag, setAg] = useState<Agree[]>([]);
  const [ref, seen] = useSeen<HTMLDivElement>();
  useEffect(() => {
    if (!seen || f.src !== 'open-meteo') return;
    let on = true;
    setAg([]);
    getAgree(place)
      .then((r) => on && !r.old && setAg(r.data.days))
      .catch(() => {});
    return () => {
      on = false;
    };
  }, [seen, place, f.src]);

  const ds = f.days;
  const lo = Math.min(...ds.map((d) => d.min ?? 99));
  const hi = Math.max(...ds.map((d) => d.max ?? -99));
  const pos = (v: number) => ((v - lo) / (hi - lo || 1)) * 100;
  return (
    <div ref={ref}>
      <Block id="days" icon="📅" title={`আগামী ${bnNum(ds.length)} দিন`} note="প্রথম তিন-চার দিনের হিসাব সবচেয়ে কাজের। দিন যত দূরের, ভুলও তত বাড়ে। কোনো দিনে চাপ দিলে বিস্তারিত খুলবে।">
        {seen && ds.length > 2 && <Days3D days={ds} asOf={f.asOf} open={open} onPick={(at) => setOpen(open === at ? null : at)} />}
        <ul className="mt-2 divide-y divide-[var(--line)]">
          {ds.map((d, i) => {
            const s = sky(d.code, true);
            const t = trust(ag.find((a) => a.at === d.at));
            const isOpen = open === d.at;
            return (
              <li key={d.at}>
                <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : d.at)} className="grid min-h-16 w-full grid-cols-[5.2rem_2rem_3.4rem_1fr] items-center gap-2 py-2 text-left sm:grid-cols-[8rem_2.5rem_10rem_6rem_1fr] sm:gap-4" data-testid="wx-day">
                  <span className="min-w-0">
                    <b className="block truncate text-[15px] text-ink">{i === 0 && f.src === 'met-no' ? 'আজ, বাকি' : dayName(d.at, f.asOf)}</b>
                    <span className="text-xs text-ink-soft">{dateBn(d.at)}</span>
                  </span>
                  <span className="text-2xl" role="img" aria-label={s.text}>
                    {s.icon}
                  </span>
                  <span className="hidden text-sm text-ink sm:block">{s.text}</span>
                  <span className="text-xs font-bold leading-tight text-ink">
                    {d.pp != null ? <span className="block">{bnNum(d.pp)}%</span> : null}
                    <span className="block font-semibold text-ink-soft">{(d.r ?? 0) >= 0.1 ? n1(d.r, ' মিমি') : 'শুকনা'}</span>
                  </span>
                  <span className="flex min-w-0 items-center gap-2 text-sm font-bold tabular-nums text-ink">
                    <span className="w-8 text-right text-ink-soft">{deg(d.min)}</span>
                    <span className="relative h-2 min-w-0 flex-1 rounded-full bg-overlay-strong" aria-hidden>
                      {d.min != null && d.max != null && <span className="absolute inset-y-0 rounded-full" style={{ left: `${pos(d.min)}%`, right: `${100 - pos(d.max)}%`, background: 'var(--wx-hot)', minWidth: 8 }} />}
                    </span>
                    <span className="w-8">{deg(d.max)}</span>
                  </span>
                </button>
                {isOpen && (
                  <div className="mb-3 rounded-2xl bg-overlay px-4 py-3 text-sm leading-relaxed text-ink" data-testid="wx-dayopen">
                    <p>
                      <b>{s.text}।</b> সূর্যোদয় {clock(d.rise)}, সূর্যাস্ত {clock(d.set)}।{d.gust != null ? ` দমকা হাওয়া ${n0(d.gust, ' কিমি/ঘণ্টা')} পর্যন্ত।` : ''}
                      {d.uv != null ? ` রোদের তেজ ${n0(d.uv)} (${uvText(d.uv)})।` : ''}
                    </p>
                    {t && (
                      <p className="mt-1">
                        <b>{t.word}:</b> <span className="text-ink-soft">{t.why}।</span>
                      </p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {ag.length > 0 && <p className="mt-3 text-xs text-ink-soft">“ভরসা” মাপা হয় ইউরোপ (ECMWF), আমেরিকা (GFS) আর জার্মানির (ICON) মডেল কতটা একমত তা দেখে, প্রথম ৭ দিনের জন্য।</p>}
      </Block>
    </div>
  );
}
