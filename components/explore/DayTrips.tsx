'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DISTRICT, mapLink } from '@/lib/explore/data';
import { dayTrips } from '@/lib/explore/plan';
import { kmText } from './km';
import { BookRow, DistrictSelect, Title, card, label, money } from './ui';

const DayMap3D = dynamic(() => import('./DayMap3D'), { ssr: false });

/** Places for a day out: a 3D map of them and their distances, tied to the list. Without 3D the list stands alone. */
export default function DayTrips({ month, from, onFrom, onBook, rest }: { month: number; from: string; onFrom(d: string): void; onBook(id: string): void; /** the full-screen library is open: free the graphics for it */ rest: boolean }) {
  const rows = useMemo(() => dayTrips(from, month).slice(0, 9), [from, month]);
  const [map, setMap] = useState<'wait' | 'ask' | 'on' | 'off'>('wait');
  const [near, setNear] = useState(false);
  const [dark, setDark] = useState(true);
  const [picked, setPicked] = useState<string | null>(null);
  const [hot, setHot] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => setPicked(null), [from, month]);

  useEffect(() => {
    const root = document.documentElement;
    const look = () => setDark(root.classList.contains('dark'));
    look();
    const mo = new MutationObserver(look);
    mo.observe(root, { attributes: true, attributeFilter: ['class'] });
    // load the scene only when the visitor comes near it
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        setNear(true);
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return setMap('off');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        const nav = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string }; deviceMemory?: number };
        const weak = nav.connection?.saveData || /2g/.test(nav.connection?.effectiveType ?? '') || (nav.deviceMemory ?? 8) <= 2;
        setMap(weak ? 'ask' : 'on');
      },
      { rootMargin: '300px' }
    );
    if (box.current) io.observe(box.current);
    return () => {
      mo.disconnect();
      io.disconnect();
    };
  }, []);
  const fail = useCallback(() => setMap('off'), []);

  const on = map === 'on' && rows.length > 0;
  const sel = on ? rows.find((r) => r.p.id === picked) : undefined;
  const pick = (id: string) => {
    if (!on) return onBook(id);
    setPicked((x) => (x === id ? null : id));
    // from the list, bring the map back into view when it has scrolled away
    const r = box.current?.getBoundingClientRect();
    if (r && r.top < 80) box.current!.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  return (
    <section className="mt-14" aria-labelledby="day">
      <Title id="day" sub="সকালে গিয়ে রাতে ফেরা যায়, আপনার জেলা থেকে সড়কে আনুমানিক ৮০ কিলোমিটারের মধ্যে। ম্যাপ ঘুরিয়ে দেখুন কোনটা কত দূরে।">এক দিনে ঘুরে আসুন</Title>
      <div className={card}>
        <label className={`${label} max-w-xs`}>আপনার জেলা<DistrictSelect value={from} onChange={onFrom} /></label>
        <div ref={box} className="mt-4 scroll-mt-28">
          {on && !rest && <DayMap3D key={dark ? 'd' : 'l'} from={from} rows={rows} picked={picked} hot={hot} onPick={setPicked} onFail={fail} />}
          {((on && rest) || (map === 'wait' && !near)) && <div className="h-[25rem] rounded-2xl bg-overlay sm:h-[30rem]" aria-hidden />}
          {map === 'ask' && rows.length > 0 && <button type="button" onClick={() => setMap('on')} className="btn-gradient min-h-12 rounded-full px-6 text-base font-bold">ম্যাপটা থ্রিডিতে দেখুন</button>}
          {map === 'off' && <p className="rounded-xl bg-overlay px-4 py-3 text-sm text-ink-soft">এই ফোন বা ব্রাউজারে থ্রিডি ম্যাপ চলছে না। নিচের তালিকায় সব দূরত্ব আছে।</p>}
        </div>
        {on && (
          <div className="mt-3 flex min-h-[8.5rem] sm:min-h-[5.5rem] flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl bg-overlay px-4 py-3" role="status" data-testid="day-pick">
            {sel ? (
              <>
                <p className="min-w-0 basis-full sm:flex-1 sm:basis-0">
                  <span className="block text-lg font-extrabold leading-snug">{sel.p.name}</span>
                  <span className="block text-sm text-ink-soft">
                    {DISTRICT[from].name} শহর থেকে {sel.trip.km < 8 ? 'কাছেই' : `আনুমানিক ${kmText(sel.trip)}, বাসে যাওয়া-আসা ${money(sel.trip.high * 2)}`}
                  </span>
                </p>
                <span className="flex gap-2">
                  <button type="button" onClick={() => onBook(sel.p.id)} className="btn-gradient min-h-11 rounded-full px-5 text-sm font-bold">বই খুলুন</button>
                  <a href={mapLink(sel.p)} target="_blank" rel="noreferrer" className="flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-bold">গুগল ম্যাপ</a>
                </span>
              </>
            ) : (
              <p className="text-sm font-semibold text-ink-soft">ম্যাপে বা তালিকায় একটা জায়গা ছুঁয়ে দিন, পথটা আলাদা করে দেখাবে।</p>
            )}
          </div>
        )}
        <ul className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3" onMouseLeave={() => setHot(null)}>
          {rows.map(({ p, trip }) => (
            <li key={p.id} onMouseEnter={() => setHot(p.id)}>
              <BookRow p={p} onBook={pick} on={on ? picked === p.id : undefined} right={<><span className="block">{kmText(trip)}</span>{trip.km >= 8 && <span className="block text-xs font-semibold text-ink-soft">যাওয়া-আসা {money(trip.high * 2)}</span>}</>} />
            </li>
          ))}
        </ul>
        {!rows.length && <p className="mt-3 text-sm text-ink-soft">এত কাছে আমাদের তালিকায় কিছু নেই।</p>}
        <p className="mt-3 text-xs leading-relaxed text-ink-soft">দূরত্ব আনুমানিক: জেলা শহর থেকে সোজা মাপ, সঙ্গে সড়কের বাঁক ধরে ২৯% বাড়ানো। ম্যাপের বাঁকা দাগ দিক দেখায়, আসল রাস্তা নয়। গোল দাগগুলো সমান দূরত্বের।</p>
      </div>
    </section>
  );
}
