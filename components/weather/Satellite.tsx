'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import { DISTRICTS, toLatLng } from '@/lib/weather/places';
import { clock, dayName } from '@/lib/weather/time';
import { Block, Fail } from './ui';
import { useFresh } from './useWeather';

/** NASA GIBS: হিমাওয়ারি উপগ্রহের অবলোহিত ছবি, দিন-রাত দেখা যায়, প্রতি ১০ মিনিটে একটি */
const tile = (t: number) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/Himawari_AHI_Band13_Clean_Infrared/default/${new Date(t).toISOString().slice(0, 19)}Z/GoogleMapsCompatible_Level6/{z}/{y}/{x}.png`;
const HALF = 30 * 60e3;
const FRAMES = 7;

/** ছবি পৌঁছাতে ৪০-৬০ মিনিট লাগে, তাই এক ঘণ্টা আগের আধা-ঘণ্টা থেকে ধরি */
const times = () => {
  const last = Math.floor((Date.now() - 60 * 60e3) / HALF) * HALF;
  return Array.from({ length: FRAMES }, (_, i) => last - (FRAMES - 1 - i) * HALF);
};

export default function Satellite({ now }: { now: number }) {
  const [open, setOpen] = useState(false);
  const [ts, setTs] = useState<number[]>([]);
  const [i, setI] = useState(FRAMES - 1);
  const [play, setPlay] = useState(false);
  const [bad, setBad] = useState(false);
  const [wait, setWait] = useState(true);
  const box = useRef<HTMLDivElement | null>(null);
  const map = useRef<import('leaflet').Map | null>(null);
  const L = useRef<typeof import('leaflet') | null>(null);
  const layers = useRef<Map<number, import('leaflet').TileLayer>>(new Map());

  /** দরকার হলে তবেই একটি সময়ের ছবি নামাই (প্রতিটি প্রায় আধা মেগাবাইট) */
  const need = useCallback((t: number) => {
    if (!map.current || !L.current || layers.current.has(t)) return;
    let got = 0;
    let lost = 0;
    const l = L.current.tileLayer(tile(t), { maxNativeZoom: 6, minZoom: 4, maxZoom: 8, opacity: 0, attribution: 'NASA GIBS, Himawari' });
    l.on('tileload', () => {
      got++;
      setWait(false);
      setBad(false);
    });
    l.on('tileerror', () => {
      lost++;
      if (lost >= 3 && !got) {
        setBad(true);
        setWait(false);
      }
    });
    l.addTo(map.current);
    layers.current.set(t, l);
  }, []);

  useEffect(() => {
    if (!open) return;
    let off = false;
    const made = layers.current;
    (async () => {
      const leaflet = (await import('leaflet')).default;
      if (off || !box.current) return;
      L.current = leaflet;
      const m = leaflet.map(box.current, { zoomControl: false, scrollWheelZoom: false, minZoom: 4, maxZoom: 8, maxBounds: [[0, 65], [40, 115]] }).setView([22.6, 90.2], 6);
      leaflet.control.zoom({ position: 'bottomright' }).addTo(m);
      map.current = m;
      for (const d of DISTRICTS)
        for (const r of d.rings) {
          const pts: [number, number][] = [];
          for (let k = 0; k < r.length; k += 2) pts.push(toLatLng(r[k], r[k + 1]));
          leaflet.polygon(pts, { color: '#ffffff', weight: 0.8, opacity: 0.7, fill: false, interactive: false }).addTo(m);
        }
      const t = times();
      setTs(t);
      need(t[FRAMES - 1]);
    })();
    return () => {
      off = true;
      map.current?.remove();
      map.current = null;
      made.clear();
    };
  }, [open, need]);

  // আধা ঘণ্টা পর পর নতুন ছবি; পুরোনো ছবির টুকরো ফেলে দিই
  useFresh(() => {
    const t = times();
    if (!map.current || t[FRAMES - 1] === ts[FRAMES - 1]) return;
    layers.current.forEach((l, k) => {
      if (t.includes(k)) return;
      l.remove();
      layers.current.delete(k);
    });
    setTs(t);
  }, 10 * 60e3, open);

  useEffect(() => {
    if (!ts.length) return;
    need(ts[i]);
    layers.current.forEach((l, t) => l.setOpacity(t === ts[i] ? 0.95 : 0));
  }, [i, ts, need]);

  useEffect(() => {
    if (!play || !ts.length) return;
    ts.forEach(need);
    const id = setInterval(() => setI((x) => (x + 1) % FRAMES), 700);
    return () => clearInterval(id);
  }, [play, ts, need]);

  return (
    <Block id="satellite" icon="🛰️" title="উপগ্রহ থেকে মেঘ" note="মহাকাশ থেকে তোলা আসল ছবি, রাতেও দেখা যায়। বঙ্গোপসাগরে মেঘ জমছে কি না, কোন দিকে যাচ্ছে, এখানে দেখুন।">
      {!open ? (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line-strong p-5 text-sm text-ink-soft">
          <p>একটি ছবি নামাতে প্রায় আধা মেগাবাইট ডেটা লাগে, তাই আপনি চাইলে তবেই খুলবে।</p>
          <button type="button" onClick={() => setOpen(true)} className="min-h-12 rounded-xl bg-[#2563eb] px-5 text-sm font-bold text-white" data-testid="wx-satopen">
            মেঘের ছবি দেখুন
          </button>
        </div>
      ) : (
        <>
          <div className="relative overflow-hidden rounded-2xl">
            <div ref={box} className="wx-sat h-[420px] w-full sm:h-[520px]" aria-label="উপগ্রহের মেঘের ছবি" data-testid="wx-sat" />
            {ts.length > 0 && !bad && (
              <p className="pointer-events-none absolute left-3 top-3 z-[500] rounded-xl bg-black/70 px-3 py-1.5 text-sm font-bold text-white">
                {wait ? 'ছবি নামছে…' : `${dayName(ts[i], now)} ${clock(ts[i])}`}
              </p>
            )}
          </div>
          {bad ? (
            <div className="mt-3">
              <Fail text="মেঘের ছবি এখন আসছে না। NASA-র সেবা কিছুক্ষণ বন্ধ থাকতে পারে, পরে আবার দেখুন।" />
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => setPlay(!play)} aria-pressed={play} className="min-h-11 rounded-xl border border-line-strong px-4 text-sm font-bold text-ink hover:bg-overlay">
                {play ? '⏸ থামান' : '▶ তিন ঘণ্টার নড়াচড়া'}
              </button>
              <input type="range" className="wx-range min-w-0 flex-1 basis-40" min={0} max={FRAMES - 1} value={i} onChange={(e) => (setPlay(false), setI(Number(e.target.value)))} aria-label="ছবির সময়" aria-valuetext={ts.length ? clock(ts[i]) : ''} />
            </div>
          )}
          <p className="mt-2 text-xs leading-relaxed text-ink-soft">ধূসর মানে মেঘ নেই বা নিচু মেঘ। নীল থেকে সবুজ, হলুদ, লাল মানে মেঘ ক্রমেই উঁচু ও ঠান্ডা, সেখানেই ঝড়-বৃষ্টির সম্ভাবনা বেশি। ছবি প্রায় এক ঘণ্টা আগের।</p>
        </>
      )}
    </Block>
  );
}
