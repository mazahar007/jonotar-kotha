'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { bnNum, timeAgoBn } from '@/lib/time';
import { clock, dayName, moon } from '@/lib/weather/time';
import { AQI, aqiBand, n0 } from '@/lib/weather/words';
import type { Air, Forecast, Place } from '@/lib/weather/types';
import { Block, Bone, Fail } from './ui';

const SunPath3D = dynamic(() => import('./Small3D').then((m) => m.SunPath3D), { ssr: false, loading: () => <div className="wx-dome" /> });
const Moon3D = dynamic(() => import('./Small3D').then((m) => m.Moon3D), { ssr: false, loading: () => <div className="wx-moon shrink-0" /> });
const Dust3D = dynamic(() => import('./Small3D').then((m) => m.Dust3D), { ssr: false, loading: () => <div className="wx-dust" /> });
/** সূক্ষ্ম ধুলার (PM2.5) ২৪ ঘণ্টার গড়ের সীমা, বিশ্ব স্বাস্থ্য সংস্থা, ২০২১ */
const WHO_PM25 = 15;
const TONE: Record<string, number> = { green: 0x10b981, amber: 0xf59e0b, orange: 0xf97316, red: 0xef4444, violet: 0x8b5cf6 };

export function AirBlock({ air, failed, old, now, reload }: { air: Air | null; failed: boolean; old: boolean; now: number; reload: () => void }) {
  const b = air?.aqi != null ? aqiBand(air.aqi) : null;
  const [flat, setFlat] = useState(false);
  const top = Math.max(200, ...(air?.hours.map((h) => h.aqi ?? 0) ?? []));
  return (
    <Block id="air" icon="🫁" title="বাতাসের মান" note="সংখ্যা যত কম, বাতাস তত ভালো। আমেরিকার AQI মাপে।">
      {failed ? (
        <Fail text="বাতাসের মান এখন আনা যাচ্ছে না।" onRetry={reload} />
      ) : !air || !b ? (
        <Bone className="h-48" />
      ) : (
        <div data-tone={b.tone}>
          <div className="flex items-center gap-4">
            <span className="wx-tone flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl border text-4xl font-bold text-ink" data-testid="wx-aqi">
              {bnNum(air.aqi!)}
            </span>
            <div className="min-w-0">
              <p className="wx-tone-tx text-lg font-bold leading-snug">{b.name}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink">{b.advice}</p>
            </div>
          </div>
          <div className="mt-5">
            <p className="text-xs font-semibold text-ink-soft">পরের ২৪ ঘণ্টা</p>
            <div className="mt-2 flex h-20 items-end gap-[2px]" role="img" aria-label={`পরের ২৪ ঘণ্টায় AQI ${bnNum(Math.min(...air.hours.map((h) => h.aqi ?? 999)))} থেকে ${bnNum(Math.max(...air.hours.map((h) => h.aqi ?? 0)))}`}>
              {air.hours.map((h) => (
                <span key={h.at} data-tone={aqiBand(h.aqi ?? 0).tone} title={`${dayName(h.at, now)} ${clock(h.at)}: ${n0(h.aqi)}, ${aqiBand(h.aqi ?? 0).name}`} className="min-w-0 flex-1 rounded-t" style={{ height: `${Math.max(4, ((h.aqi ?? 0) / top) * 100)}%`, background: 'var(--tone)' }} />
              ))}
            </div>
            <p className="mt-1 flex justify-between text-xs text-ink-soft">
              <span>এখন</span>
              {air.hours[12] && <span>{clock(air.hours[12].at)}</span>}
              {air.hours.length > 1 && <span>{clock(air.hours[air.hours.length - 1].at)}</span>}
            </p>
          </div>
          {air.pm25 != null && !flat && (
            <figure className="mt-5">
              <Dust3D pm={air.pm25} limit={WHO_PM25} tone={TONE[b.tone] ?? 0x94a3b8} onFail={() => setFlat(true)} />
              <figcaption className="mt-2 grid grid-cols-2 gap-3 text-center text-sm text-ink-soft">
                <span>
                  এখন <b className="block text-base text-ink">{n0(air.pm25, ' ফোঁটা')}</b>
                </span>
                <span>
                  WHO-র সীমা (দিনের গড়) <b className="block text-base text-ink">{bnNum(WHO_PM25)} ফোঁটা</b>
                </span>
                <span className="col-span-2 text-xs">এক ঘনমিটার বাতাসের বাক্স। প্রতি ফোঁটা ১ মাইক্রোগ্রাম সূক্ষ্ম ধুলা (PM2.5), চোখে দেখার মতো বড় করে আঁকা।</span>
              </figcaption>
            </figure>
          )}
          <p className="mt-3 text-sm text-ink-soft">
            সূক্ষ্ম ধুলা (PM2.5) {n0(air.pm25, ' µg/m³')}, মোটা ধুলা (PM10) {n0(air.pm10, ' µg/m³')}
          </p>
          <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-soft">
            {AQI.slice(0, 5).map((x, i) => (
              <span key={x.name} data-tone={x.tone} className="inline-flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full" style={{ background: 'var(--tone)' }} />
                {bnNum(i ? AQI[i - 1].max + 1 : 0)}–{bnNum(x.max)} {x.name}
              </span>
            ))}
          </p>
          <p className="mt-3 text-xs text-ink-soft">
            {old ? 'নতুন তথ্য আনা যায়নি, এটা আগের। ' : ''}নেওয়া হয়েছে {timeAgoBn(new Date(air.fetched).toISOString(), now)}। উৎস: Copernicus CAMS, Open-Meteo হয়ে। বড় এলাকার গড় হিসাব, রাস্তার ধারে আরও খারাপ হতে পারে।
          </p>
        </div>
      )}
    </Block>
  );
}

export function SunMoon({ f, place, now }: { f: Forecast; place: Place; now: number }) {
  const [flat, setFlat] = useState(false);
  const d = f.days[0];
  if (!d) return null;
  const p = Math.max(0, Math.min(1, (now - d.rise) / (d.set - d.rise)));
  const up = now >= d.rise && now <= d.set;
  const a = Math.PI * (1 - p);
  const len = Math.round((d.set - d.rise) / 60000);
  const m = moon(now);
  // চাঁদের আলো পড়া অংশ
  const r = 26;
  const k = Math.cos(2 * Math.PI * m.age);
  const wax = m.age < 0.5;
  return (
    <Block id="sun" icon="🌅" title="সূর্য ও চাঁদ">
      {flat ? (
        <svg viewBox="0 0 300 150" className="mx-auto block w-full max-w-sm" role="img" aria-label={`সূর্যোদয় ${clock(d.rise)}, সূর্যাস্ত ${clock(d.set)}`}>
          <path d="M30 125A120 110 0 0 1 270 125" fill="none" stroke="var(--line-strong)" strokeWidth={2} strokeDasharray="4 6" />
          <line x1={10} x2={290} y1={125} y2={125} stroke="var(--line)" />
          <circle cx={150 + 120 * Math.cos(a)} cy={125 - 110 * Math.sin(a)} r={12} fill={up ? '#f59e0b' : 'var(--surface2)'} stroke={up ? 'none' : 'var(--line-strong)'} strokeWidth={2} />
        </svg>
      ) : (
        <SunPath3D now={now} rise={d.rise} set={d.set} lat={place.lat} lng={place.lng} onFail={() => setFlat(true)} />
      )}
      <div className="mt-3 grid grid-cols-2 gap-3 text-center">
        <p className="text-sm text-ink-soft">
          সূর্যোদয় <b className="block text-lg text-ink">{clock(d.rise)}</b>
        </p>
        <p className="text-sm text-ink-soft">
          সূর্যাস্ত <b className="block text-lg text-ink">{clock(d.set)}</b>
        </p>
      </div>
      <p className="mt-3 text-center text-sm text-ink-soft">
        আজ দিন {bnNum(Math.floor(len / 60))} ঘণ্টা {bnNum(len % 60)} মিনিটের
      </p>
      <div className="mt-5 flex items-center gap-4 rounded-2xl bg-overlay p-4">
        {flat ? (
          <svg viewBox="-30 -30 60 60" className="h-14 w-14 shrink-0" aria-hidden>
            <circle r={r} fill="#475569" />
            <path d={`M0 ${-r}A${r} ${r} 0 0 ${wax ? 1 : 0} 0 ${r}A${Math.abs(k) * r} ${r} 0 0 ${wax === k > 0 ? 0 : 1} 0 ${-r}`} fill="#fde68a" />
          </svg>
        ) : (
          <Moon3D age={m.age} onFail={() => setFlat(true)} />
        )}
        <p className="text-sm leading-relaxed text-ink-soft">
          <b className="block text-base text-ink">{m.name}</b>
          চাঁদের {bnNum(m.lit)}% আলোকিত। এটা গড় হিসাব, ধর্মীয় তারিখ ঠিক করতে ব্যবহার করবেন না।
        </p>
      </div>
    </Block>
  );
}
