'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { bnNum } from '@/lib/time';
import { clock, dayName } from '@/lib/weather/time';
import { deg, n0, n1, sky, windFrom } from '@/lib/weather/words';
import type { Forecast, Place } from '@/lib/weather/types';
import Stage3D from './Stage3D';
import { Block } from './ui';
import { CAM, village, type Moment } from './village';

/** গ্রামের ওপর এখনকার আকাশ; নিচের দাগ টানলে পরের ৪৮ ঘণ্টা কেমন যাবে দেখা যায় */
export default function Sky3D({ f, place, now }: { f: Forecast; place: Place; now: number }) {
  const hs = f.hours.slice(0, 48);
  const [i, setI] = useState(0);
  const [play, setPlay] = useState(false);
  const [bad, setBad] = useState(false);
  const h = hs[Math.min(i, hs.length - 1)];
  const last = hs.length - 1;
  // প্রথম ঘরটা "এখন", তাই সূর্যও এখনকার জায়গায়
  const at = h ? (i === 0 ? Math.max(h.at, Math.min(now, h.at + 3600e3)) : h.at) : 0;
  const m = useRef<Moment>({ at: 0, code: 0, rain: 0, wind: 0, from: 0, lat: 0, lng: 0 });
  if (h) m.current = { at, code: i === 0 ? f.now.code : h.code, rain: i === 0 ? Math.max(f.now.r ?? 0, h.r ?? 0) : h.r ?? 0, wind: h.ws ?? 0, from: h.wd ?? 0, lat: place.lat, lng: place.lng };
  const setup = useMemo(() => village(() => m.current), []);

  useEffect(() => {
    if (!play) return;
    const id = setInterval(() => setI((x) => (x >= last ? x : x + 1)), 650);
    return () => clearInterval(id);
  }, [play, last]);
  useEffect(() => {
    if (play && i >= last) setPlay(false);
  }, [play, i, last]);

  if (!h || bad) return null;
  const s = sky(m.current.code, h.day);
  return (
    <Block id="sky3d" icon="🏡" title="৩ডিতে আকাশ" note="আপনার এলাকার পূর্বাভাস থেকে আঁকা। নিচের দাগ টানুন, পরের দুই দিনের রোদ, মেঘ, বৃষ্টি আর বাতাস বদলাতে দেখুন।">
      <Stage3D
        testid="wx-village"
        className="wx-village rounded-2xl"
        label={`${dayName(h.at, f.asOf)} ${i ? clock(h.at) : 'এখন'}: ${s.text}, ${deg(h.t)}, বৃষ্টি ${n1(h.r, ' মিমি')}, বাতাস ${n0(h.ws, ' কিমি')}।`}
        cam={CAM}
        limit={{ yaw: 0.35, pitch: [0.1, 0.42] }}
        setup={setup}
        watch={[i, f, place.id, now]}
        onFail={() => setBad(true)}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 bg-gradient-to-b from-black/45 to-transparent p-3 pb-8 text-white sm:p-4 sm:pb-10" aria-live={play ? 'off' : 'polite'} data-testid="wx-sky3d-text">
          <p className="shrink-0 whitespace-nowrap leading-snug">
            <b className="block text-lg">{i === 0 ? 'এখন' : `${dayName(h.at, f.asOf)}, ${clock(h.at)}`}</b>
            <span className="text-sm">
              {s.icon} {s.text}
            </span>
          </p>
          <p className="text-right leading-snug">
            <b className="block text-3xl leading-none">{deg(i === 0 ? f.now.t : h.t)}</b>
            <span className="text-xs">
              {(h.r ?? 0) >= 0.1 ? `বৃষ্টি ${n1(h.r, ' মিমি')}, ` : ''}বাতাস {n0(h.ws, ' কিমি/ঘণ্টা')} {windFrom(h.wd)}
            </span>
          </p>
        </div>
        <p className="pointer-events-none absolute inset-x-3 bottom-2 flex justify-between text-xs font-bold text-white" aria-hidden>
          <span className="rounded bg-black/40 px-1.5">পূর্ব</span>
          <span className="rounded bg-black/40 px-1.5">দক্ষিণ</span>
          <span className="rounded bg-black/40 px-1.5">পশ্চিম</span>
        </p>
      </Stage3D>
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (!play && i >= last) setI(0);
            setPlay(!play);
          }}
          className="min-h-11 shrink-0 rounded-xl bg-[#2563eb] px-4 text-sm font-bold text-white"
        >
          {play ? '⏸ থামান' : '▶ চালান'}
        </button>
        <input
          type="range"
          className="wx-range"
          min={0}
          max={last}
          value={i}
          onChange={(e) => (setPlay(false), setI(Number(e.target.value)))}
          aria-label={`পরের ${bnNum(last)} ঘণ্টার কোন সময়`}
          aria-valuetext={`${dayName(h.at, f.asOf)} ${clock(h.at)}`}
        />
      </div>
      <p className="mt-1 text-xs text-ink-soft">কমলা নিশান দেখায় বাতাস কোন দিকে যাচ্ছে আর কত জোরে। সূর্য-চাঁদের জায়গা মোটামুটি, পর্দায় ধরাতে একটু চাপানো।</p>
    </Block>
  );
}
