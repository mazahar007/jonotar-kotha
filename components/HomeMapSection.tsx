'use client';

import Link from '@/components/ui/WarmLink';
import { useEffect, useState } from 'react';
import type { MiniMap } from '@/app/api/map/mini/route';
import SampleSectionHead from './SampleSectionHead';
import { IconChevronRight, IconNav } from './icons';
import { LAYERS } from '@/lib/map-layers';
import { useMember } from '@/lib/member';
import { bnNum } from '@/lib/time';

const KEY = 'jk_map_district';
const L = LAYERS.slice(0, 5);

/**
 * Home: one district drawn from its real border, with a dot for each real hospital, pharmacy and place
 * to visit. A few KB, no map library; the full map opens on a tap.
 */
export default function HomeMapSection() {
  const { member } = useMember();
  const [d, setD] = useState<number | null>(null);
  const [m, setM] = useState<MiniMap | null>(null);
  const [failed, setFailed] = useState(false);
  const home = member?.home?.district_id ?? null;
  useEffect(() => {
    if (member === undefined) return;
    let saved = 0;
    try {
      saved = Number(localStorage.getItem(KEY)) || 0;
    } catch {
      /* none */
    }
    let alive = true;
    const id = d ?? (saved || home);
    fetch(`/api/map/mini${id ? `?district_id=${id}` : ''}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((x) => alive && (setM(x), setFailed(false)))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [d, home, member === undefined]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (id: number) => {
    setD(id);
    try {
      localStorage.setItem(KEY, String(id));
    } catch {
      /* this visit only */
    }
  };
  const to = (l?: string) => `/map?d=${m?.id ?? ''}${l ? `&l=${l}` : ''}`;

  return (
    <section className="space-y-4" data-testid="home-map">
      <SampleSectionHead badge="ম্যাপ" title="কাছের সবকিছু" gradient="ম্যাপে" size="page" action={<Link href={to()} className="jk-more">বড় ম্যাপ<IconChevronRight className="h-4 w-4" /></Link>} />
      <div className="jk-card jk-solid overflow-hidden sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Link href={to()} aria-label={m ? `${m.name} জেলার বড় ম্যাপ খুলুন` : 'বড় ম্যাপ খুলুন'} className="jk-mini relative flex min-h-[270px] items-center justify-center p-3 sm:min-h-[340px]">
          {m ? (
            <svg viewBox={`-4 -4 ${m.w + 8} ${m.h + 12}`} className="max-h-[300px] w-full max-w-[340px]" aria-hidden>
              <path d={m.path} transform="translate(0 6)" className="jk-mini-side" />
              <path d={m.path} className="jk-mini-top" />
              {m.dots.map(([x, y, l], i) => (
                <circle key={i} cx={x} cy={y} r={l === 4 ? 4.2 : 2.3} fill={L[l].color} stroke={l === 4 ? '#fff' : 'none'} strokeWidth={1.2} />
              ))}
              <g transform={`translate(${m.town[0]} ${m.town[1]})`}>
                <circle r="7" className="jk-mini-ring" />
                <text y="-11" textAnchor="middle" className="jk-mini-name">{m.name}</text>
              </g>
            </svg>
          ) : (
            <span className="text-[15px] font-semibold text-ink-soft">{failed ? 'ছবিটা আসেনি, চাপ দিয়ে বড় ম্যাপ খুলুন' : 'ম্যাপ আঁকা হচ্ছে…'}</span>
          )}
        </Link>
        <div className="flex min-w-0 flex-col p-4 sm:p-5">
          <label className="jk-chip relative !min-h-12 w-fit cursor-pointer !pr-9">
            <span aria-hidden>📍</span>
            <span className="sr-only">জেলা</span>
            <select value={m?.id ?? ''} onChange={(e) => pick(Number(e.target.value))} className="-my-3 -ml-7 -mr-9 min-h-12 cursor-pointer appearance-none rounded-full bg-transparent pl-7 pr-9 text-base font-semibold text-ink outline-none" data-testid="home-map-district">
              {!m && <option value="">জেলা</option>}
              {m?.districts.map(([id, name]) => <option key={id} value={id}>{name} জেলা</option>)}
            </select>
            <IconChevronRight className="pointer-events-none absolute right-3.5 h-4 w-4 rotate-90 text-ink-soft" />
          </label>
          <ul className="mt-3 grid grid-cols-1 min-[360px]:grid-cols-2 gap-2 sm:grid-cols-1">
            {L.map((l, i) => (
              <li key={l.key} className={i === 4 ? 'min-[360px]:col-span-2 sm:col-span-1' : ''}>
                <Link href={to(l.key)} prefetch={false} className="flex min-h-12 items-center gap-2.5 rounded-2xl bg-overlay px-3 py-1.5">
                  <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-full" style={{ background: l.color }} />
                  <span className="min-w-0 flex-1 text-[15px] font-semibold leading-tight text-ink">{l.label}</span>
                  {m?.counts[i] != null && <span className="shrink-0 text-[15px] font-bold text-ink">{bnNum(m.counts[i]!)}</span>}
                </Link>
              </li>
            ))}
          </ul>
          <Link href={to()} className="btn-gradient mt-3 flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-base font-bold text-white">
            <IconNav className="h-5 w-5" /> ম্যাপ খুলে কাছেরটা দেখুন
          </Link>
        </div>
      </div>
    </section>
  );
}
