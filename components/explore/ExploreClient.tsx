'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import BottomNav from '../BottomNav';
import SectionHeader from '../SectionHeader';
import TravelTabs from '../travel/TravelTabs';
import { ListingDetail } from '../listings/ListingCard';
import type { Listing } from '@/lib/listings-types';
import { DISTRICT, DISTRICTS, DIVISIONS, KINDS, MAP_H, MAP_W, PLACE, PLACES, placesOf, whereOf, type Kind, type Place } from '@/lib/explore/data';
import {
  FARE,
  FARE_DATE,
  FARE_SOURCE,
  HOLIDAY_SOURCE,
  MONTHS,
  MONTHS_SHORT,
  districtSeason,
  longBreaks,
  makePlan,
  roomsOf,
  routeLink,
  seasonOf,
  suggest,
  todayDhaka,
  withinBudget,
  type Season,
} from '@/lib/explore/plan';
import { AIR_SRC, FLIGHTS, HARD_BOOKS, SEATS, TRAINS, TRAIN_SRC, isClosed, type Mode, type Seat } from '@/lib/explore/guide';
import { bnNum } from '@/lib/time';
import BookReader from './BookReader';
import DayTrips from './DayTrips';
import { Companions, Festivals, Offline, Split, Trails } from './Extras';
import { A, BookRow, DistrictSelect, Num, Title, bnDate, card, chip, label, money } from './ui';
import { shareText, useTrip } from './useTrip';

const Library3D = dynamic(() => import('./Library3D'), { ssr: false });

const FILL: Record<Season, string> = { best: 'var(--teal)', ok: 'color-mix(in srgb, #3b82f6 32%, var(--surface2))', avoid: '#f59e0b' };
/** ভ্রমণ পাঠাগার: the way into the 3D library, plus every tool as an ordinary page (works without 3D). */
export default function ExploreClient() {
  const { prefs, setPrefs, saved, toggleSaved } = useTrip();
  // the server doesn't know the visitor's date; both sides start from the same month, then it is set
  const [month, setMonth] = useState(1);
  const [today, setToday] = useState('');
  const [book, setBook] = useState<string | null>(null);
  const [member, setMember] = useState<Listing | null>(null);
  const [in3d, setIn3d] = useState(false);
  const [target, setTarget] = useState<{ id: string; n: number } | null>(null);
  const [no3d, setNo3d] = useState('');
  const [district, setDistrict] = useState('coxsbazar');

  const qs = useRef(useSearchParams());
  const enter = useCallback((id?: string) => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return setNo3d('এই ফোন বা ব্রাউজারে থ্রিডি চলছে না। নিচের সাধারণ তালিকায় সব বই আর হিসাব আছে।');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    setTarget(id ? { id, n: Date.now() } : null);
    setIn3d(true);
  }, []);

  useEffect(() => {
    const t = todayDhaka();
    setToday(t);
    setMonth(Number(t.slice(5, 7)));
    const u = qs.current;
    const b = u.get('book');
    if (b && PLACE[b]) setBook(b);
    const d = u.get('district');
    if (d && DISTRICT[d]) setDistrict(d);
    if (u.get('view') === '3d') enter();
    if (u.get('view') === 'day') setTimeout(() => document.getElementById('day')?.scrollIntoView({ block: 'start' }), 60);
  }, [enter]);

  const fail = useCallback(() => {
    setIn3d(false);
    setNo3d('থ্রিডি পাঠাগার বন্ধ হয়ে গেছে, ফোনের গ্রাফিক্স কুলাতে পারেনি। নিচের সাধারণ তালিকায় সব বই আর হিসাব আছে।');
  }, []);

  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4 text-ink">
        <SectionHeader as="h1" gradient mark={['travel', 'teal']} title="থ্রিডি ভ্রমণ পাঠাগার" subtitle={`৬৪ জেলার ${bnNum(PLACES.length)}টি দর্শনীয় স্থান, প্রতিটা একেকটা বই। হেঁটে হেঁটে খুঁজুন, খুলে পড়ুন, তারপর খরচ আর দিনের হিসাব মিলিয়ে বেরিয়ে পড়ুন।`} />
        <TravelTabs active="explore" />

        <Hero onEnter={() => enter()} note={no3d} />
        <DayTrips month={month} from={prefs.from} onFrom={(from) => setPrefs({ from })} onBook={setBook} rest={in3d} />
        <MonthMap month={month} onMonth={setMonth} district={district} onDistrict={setDistrict} onBook={setBook} />
        <Companions month={month} prefs={prefs} setPrefs={setPrefs} onBook={setBook} />
        <Budget month={month} prefs={prefs} setPrefs={setPrefs} onDistrict={(d) => { setDistrict(d); document.getElementById('map')?.scrollIntoView({ behavior: 'smooth' }); }} />
        <Planner month={month} district={district} onDistrict={setDistrict} days={prefs.days} onDays={(days) => setPrefs({ days })} saved={saved} family={prefs.group === 'family'} onBook={setBook} />
        <Festivals today={today} month={month} onBook={setBook} />
        <Holidays today={today} onBook={setBook} />
        <Trails month={month} onBook={setBook} />
        <Catalogue month={month} saved={saved} onSave={toggleSaved} onBook={setBook} />
        <Split />
        <Offline saved={saved} />
        <Safety />
        <Sources />
      </main>
      <BottomNav />
      {in3d && (
        <Library3D
          month={month}
          onMonth={setMonth}
          onBook={setBook}
          onMember={setMember}
          onExit={() => { setIn3d(false); setBook(null); }}
          onFail={fail}
          reading={!!book || !!member}
          target={target}
        />
      )}
      {book && (
        <BookReader
          id={book}
          prefs={prefs}
          saved={saved.includes(book)}
          onSave={toggleSaved}
          onClose={() => setBook(null)}
          onOpen={(id) => {
            if (!in3d) return setBook(id);
            // inside the library: close this book and walk to the other one
            setBook(null);
            setTarget({ id, n: Date.now() });
          }}
          goLabel={in3d ? 'হেঁটে এই বইয়ের কাছে যান' : 'এই বই খুলুন'}
        />
      )}
      {member && <ListingDetail l={member} onClose={() => setMember(null)} />}
    </>
  );
}

function Hero({ onEnter, note }: { onEnter(): void; note: string }) {
  return (
    <section className="relative mt-6 overflow-hidden rounded-3xl border border-line-strong bg-[#111a2e] text-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/explore/library.webp" alt="থ্রিডি পাঠাগারের ভেতর: মাঝখানে বাংলাদেশের মানচিত্র, চারপাশে বিভাগের ঘর" width={1440} height={810} className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0b1226] via-[#0b1226]/55 to-transparent sm:bg-gradient-to-r sm:from-[#0b1226]/95 sm:via-[#0b1226]/60" />
      <div className="relative flex min-h-[26rem] flex-col justify-end gap-3 p-5 sm:max-w-xl sm:justify-center sm:p-10">
        <h2 className="text-2xl font-extrabold leading-snug sm:text-4xl sm:leading-snug">আট বিভাগের আট ঘর, হেঁটে ঘুরুন</h2>
        <p className="text-[15px] leading-relaxed text-slate-200">মানচিত্রের জেলায় চাপ দিলে সেই জেলার তাকে পৌঁছে যাবেন। বই টানলে খুলে যাবে উইকিপিডিয়ার লেখা আর ছবি।</p>
        <div className="mt-1 flex flex-wrap gap-2">
          <button type="button" onClick={onEnter} className="btn-gradient min-h-12 rounded-full px-6 text-base font-bold" data-testid="enter-3d">
            পাঠাগারে ঢুকুন
          </button>
          <a href="#books" className="flex min-h-12 items-center rounded-full border border-white/35 px-5 text-base font-bold">
            তালিকায় দেখুন
          </a>
        </div>
        {note && <p role="alert" className="rounded-xl bg-amber-500/20 px-4 py-3 text-sm font-semibold text-amber-100">{note}</p>}
      </div>
    </section>
  );
}

function MonthMap({ month, onMonth, district, onDistrict, onBook }: { month: number; onMonth(m: number): void; district: string; onDistrict(d: string): void; onBook(id: string): void }) {
  const d = DISTRICT[district];
  const paths = useMemo(() => DISTRICTS.map((x) => ({ id: x.id, name: x.name, path: x.rings.map((r) => `M${r.reduce((s, v, i) => s + (i ? (i % 2 ? ' ' : 'L') : '') + v, '')}Z`).join('') })), []);
  const list = [...placesOf(district)].sort((a, b) => Number(seasonOf(b, month) === 'best') - Number(seasonOf(a, month) === 'best'));
  return (
    <section className="mt-14" aria-labelledby="map">
      <Title id="map" sub="মাস বাছুন, মানচিত্র বলে দেবে কোন জেলা তখন ভালো। জেলায় চাপ দিলে সেখানকার বইগুলো দেখাবে।">কোন মাসে কোথায়</Title>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-3 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="মাস">
        {MONTHS_SHORT.map((m, i) => (
          <button key={m} type="button" onClick={() => onMonth(i + 1)} aria-pressed={month === i + 1} aria-label={MONTHS[i]} className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-bold ${month === i + 1 ? 'btn-gradient' : 'border border-line bg-surface'}`}>
            {m}
          </button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <div className={card}>
          <svg viewBox={`-6 -4 ${MAP_W + 12} ${MAP_H + 8}`} className="mx-auto max-h-[34rem] w-full" role="group" aria-label={`${MONTHS[month - 1]} মাসে জেলার মানচিত্র`}>
            {[...paths].sort((a, b) => Number(a.id === district) - Number(b.id === district)).map((x) => (
              <path
                key={x.id}
                d={x.path}
                style={{ fill: FILL[districtSeason(x.id, month)] }}
                stroke={x.id === district ? '#8b5cf6' : 'var(--surface)'}
                strokeWidth={x.id === district ? 8 : 2.5}
                strokeLinejoin="round"
                className="cursor-pointer transition-[fill] hover:brightness-110"
                onClick={() => onDistrict(x.id)}
              >
                <title>{x.name}</title>
              </path>
            ))}
          </svg>
          <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs font-semibold text-ink-soft">
            {([['best', 'ভালো সময়'], ['ok', 'যাওয়া যায়'], ['avoid', 'এড়ানো ভালো']] as const).map(([k, t]) => (
              <li key={k} className="flex items-center gap-1.5"><span className="h-3 w-3 rounded" style={{ background: FILL[k] }} />{t}</li>
            ))}
          </ul>
        </div>
        <div className={card}>
          <label className={label}>
            জেলা
            <DistrictSelect value={district} onChange={onDistrict} />
          </label>
          <p className="mt-4 text-sm text-ink-soft">
            {DIVISIONS.find((x) => x.id === d.div)?.name} বিভাগ · {bnNum(list.length)}টি বই · {MONTHS[month - 1]} মাসে {{ best: 'ভালো সময়', ok: 'যাওয়া যায়', avoid: 'এড়ানো ভালো' }[districtSeason(district, month)]}
          </p>
          <ul className="mt-2 divide-y divide-[var(--line)]">
            {list.map((p) => (
              <li key={p.id} className="py-1">
                <BookRow p={p} onBook={onBook} right={isClosed(p.id) ? <span className="text-xs" style={{ color: 'var(--chip-amber-tx)' }}>এখন বন্ধ</span> : seasonOf(p, month) === 'best' ? <span className="text-xs text-teal-glow">এখন ভালো</span> : undefined} />
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="mt-3 text-xs text-ink-soft">সময়টা জায়গার ধরন ধরে সাধারণ নিয়ম, আবহাওয়ার পূর্বাভাস নয়। বের হওয়ার আগে পূর্বাভাস দেখে নিন।</p>
    </section>
  );
}

type Prefs = ReturnType<typeof useTrip>['prefs'];
function Budget({ month, prefs, setPrefs, onDistrict }: { month: number; prefs: Prefs; setPrefs(p: Partial<Prefs>): void; onDistrict(d: string): void }) {
  const [more, setMore] = useState(false);
  const rows = useMemo(() => withinBudget(prefs, month), [prefs, month]);
  // does any train or flight we know start here?
  const served = prefs.mode === 'bus' || (prefs.mode === 'train' ? TRAINS : FLIGHTS).some((r) => r.a === prefs.from || r.b === prefs.from);
  const show = more ? rows : rows.slice(0, 6);
  return (
    <section className="mt-14" aria-labelledby="budget">
      <Title id="budget" sub="বাস, ট্রেন না বিমান বেছে নিন। থাকা আর খাওয়ার খরচ আপনি নিজের মতো বসান, আমরা যোগ করে দেখাই।">এই টাকায় কোথায় যাওয়া যায়</Title>
      <div className={card} data-testid="budget">
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div className="grid w-full grid-cols-3 gap-2 sm:w-auto" role="group" aria-label="কীভাবে যাবেন">
            {([['bus', '🚌 বাস'], ['train', '🚆 ট্রেন'], ['air', '✈️ বিমান']] as [Mode, string][]).map(([k, t]) => (
              <button key={k} type="button" onClick={() => setPrefs({ mode: k })} aria-pressed={prefs.mode === k} className={`min-h-12 whitespace-nowrap rounded-xl px-2 text-[15px] font-bold sm:px-5 sm:text-base ${prefs.mode === k ? 'btn-gradient' : 'border border-line'}`}>{t}</button>
            ))}
          </div>
          {prefs.mode === 'train' && (
            <div className="flex gap-2" role="group" aria-label="কোন আসন">
              {(Object.keys(SEATS) as Seat[]).map((k) => <button key={k} type="button" onClick={() => setPrefs({ seat: k })} aria-pressed={prefs.seat === k} className={`min-h-12 rounded-xl px-4 text-sm font-bold ${prefs.seat === k ? 'border-2 border-brand bg-brand/10 text-brand' : 'border border-line'}`}>{SEATS[k]}</button>)}
            </div>
          )}
          {prefs.mode === 'air' && <div className="w-full sm:w-72"><Num text="টিকিটের দাম নিজে বসান, এক দিকে (৳)" value={prefs.ticket} min={0} max={50000} step={100} onChange={(ticket) => setPrefs({ ticket })} /></div>}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className={label}>কোথা থেকে<DistrictSelect value={prefs.from} onChange={(from) => setPrefs({ from })} /></label>
          <Num text="মোট বাজেট (৳)" value={prefs.budget} min={500} max={1000000} step={500} onChange={(budget) => setPrefs({ budget })} />
          <Num text="কতজন" value={prefs.people} min={1} max={40} onChange={(people) => setPrefs({ people, kids: Math.min(prefs.kids, people - 1) })} />
          <Num text="কত দিন" value={prefs.days} min={1} max={10} onChange={(days) => setPrefs({ days })} />
        </div>
        <details className="mt-4 rounded-2xl bg-overlay px-4 py-3">
          <summary className="min-h-8 cursor-pointer text-sm font-bold">থাকা-খাওয়ার ধরে নেওয়া খরচ বদলান</summary>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Num text="এক রুম, এক রাত (৳)" value={prefs.room} min={0} max={50000} step={100} onChange={(room) => setPrefs({ room })} />
            <Num text="খাওয়া, জনপ্রতি দিনে (৳)" value={prefs.food} min={0} max={10000} step={50} onChange={(food) => setPrefs({ food })} />
            <Num text="লোকাল ঘোরা, জনপ্রতি দিনে (৳)" value={prefs.local} min={0} max={10000} step={50} onChange={(local) => setPrefs({ local })} />
          </div>
          <p className="mt-2 text-xs text-ink-soft">এগুলো কোনো হোটেল বা রেস্তোরাঁর আসল দাম নয়, শুরুর জন্য ধরা সংখ্যা। এখন {bnNum(roomsOf(prefs))}টা রুম ধরা, ওপরে কার সঙ্গে যাচ্ছেন বদলালে এটা বদলায়।</p>
        </details>
        <p className="mt-5 text-base font-extrabold" role="status">{rows.length ? `${bnNum(rows.length)}টি জেলা এই বাজেটে আসে` : served ? 'এই বাজেটে কোনো জেলা আসছে না। দিন বা লোক কমিয়ে দেখুন।' : `${DISTRICT[prefs.from].name} থেকে ${prefs.mode === 'train' ? 'ট্রেনের' : 'বিমানের'} প্রকাশিত ভাড়া আমাদের কাছে নেই। ঢাকা থেকে দেখুন, বা বাস বাছুন।`}</p>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {show.map(({ d, cost, season }) => (
            <li key={d.id}>
              <button type="button" onClick={() => onDistrict(d.id)} className="h-full w-full rounded-2xl border border-line bg-cream p-4 text-left transition hover:border-brand">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-lg font-extrabold">{d.name}</span>
                  <span className="text-lg font-extrabold text-teal-glow">{money(cost.total)}</span>
                </span>
                <span className="mt-1 block text-sm leading-snug text-ink-soft">{placesOf(d.id).slice(0, 2).map((p) => p.name).join(', ')}</span>
                <span className="mt-2 block text-xs text-ink-soft">
                  {{ bus: 'বাস', train: 'ট্রেন', air: 'বিমান' }[prefs.mode]} {money(cost.ride)} · থাকা {money(cost.stay)} · খাওয়া {money(cost.food)} · ঘোরা {money(cost.local)}
                </span>
                <span className="mt-1 block text-xs font-semibold">
                  {cost.end ? `${cost.end} পর্যন্ত` : `${cost.trip.known ? '' : 'আনুমানিক '}${bnNum(cost.trip.km)} কিমি`}{season === 'best' ? <span className="text-teal-glow"> · এই মাসে ভালো</span> : season === 'avoid' ? <span style={{ color: 'var(--chip-amber-tx)' }}> · এই মাসে এড়ানো ভালো</span> : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {rows.length > 6 && (
          <button type="button" onClick={() => setMore(!more)} className="mt-4 min-h-11 rounded-full border border-line px-5 text-sm font-bold">{more ? 'কম দেখান' : `বাকি ${bnNum(rows.length - 6)}টি দেখান`}</button>
        )}
        {prefs.mode === 'bus' && (<p className="mt-4 text-xs leading-relaxed text-ink-soft">
          বাসভাড়া যাওয়া-আসা, ৪০ সিটের নন-এসি বাসের হারে (কিলোমিটারে {bnNum(FARE.seat40.toFixed(2))} টাকা)। ৫১ সিটের বাসে হার {bnNum(FARE.seat51.toFixed(2))} টাকা, {FARE_DATE} থেকে চালু। {' '}
          <a href={FARE_SOURCE} target="_blank" rel="noreferrer" className="underline">ভাড়ার খবর</a>। কয়েকটা রুটের দূরত্ব বিআরটিএর তালিকার, বাকিগুলো মানচিত্র থেকে আনুমানিক। টোল, ফেরি আর লঞ্চ ধরা নেই।
        </p>)}
        {prefs.mode === 'train' && (
          <p className="mt-4 text-xs leading-relaxed text-ink-soft">
            আন্তনগর ট্রেনের প্রকাশিত ভাড়া, যাওয়া-আসা, অনলাইন চার্জ ছাড়া। চট্টগ্রাম, কক্সবাজার, সিলেট আর জামালপুরের ভাড়া ২০ ডিসেম্বর ২০২৫ থেকে, বাকিগুলো ৪ মে ২০২৪ থেকে চালু। এরপর বদলেছে এমন খবর পাইনি। যেসব পথের ভাড়া জানি না সেগুলো দেখাইনি, আর এক শহরে কয়েক পথের ট্রেনে ভাড়া আলাদা হতে পারে। উৎস: <A s={TRAIN_SRC[0]} />, <A s={TRAIN_SRC[1]} />। টিকিট কাটার আগে রেলওয়ের সাইটে মিলিয়ে নিন।
          </p>
        )}
        {prefs.mode === 'air' && (
          <p className="mt-4 text-xs leading-relaxed text-ink-soft">
            {prefs.ticket ? 'আপনার বসানো টিকিটের দাম দিয়ে হিসাব, যাওয়া-আসা।' : 'শুরুর হিসাব নভোএয়ারের ২৫ মার্চ ২০২৬-এর ভাড়া দিয়ে, যাওয়া-আসা।'} বিমানভাড়া রোজ বদলায়, তাই এখনকার দাম দেখে ওপরে বসান। যশোর আর রাজশাহীর ভাড়া পাইনি, নিজে দাম বসালে ওগুলোও আসবে। উৎস: <A s={AIR_SRC} />।
          </p>
        )}
      </div>
    </section>
  );
}

function Planner({ month, district, onDistrict, days, onDays, saved, family, onBook }: { month: number; district: string; onDistrict(d: string): void; days: number; onDays(n: number): void; saved: string[]; family: boolean; onBook(id: string): void }) {
  const [mine, setMine] = useState(false);
  const [skip, setSkip] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  useEffect(() => setSkip([]), [district, mine]);
  const useMine = mine && saved.length > 0;
  const n = Math.min(5, days);
  const plan = useMemo(() => makePlan(district, n, month, useMine ? saved : [], family ? [...skip, ...HARD_BOOKS] : skip), [district, n, month, useMine, saved, skip, family]);
  const d = DISTRICT[district];
  const share = async () => {
    const text = [`${d.name}: ${bnNum(plan.days.length)} দিনের ভ্রমণ প্ল্যান`, ...plan.days.map((x, i) => `দিন ${bnNum(i + 1)}: ${x.stops.map((s) => s.p.name).join(' → ')}`)].join('\n');
    const r = await shareText(`${d.name} ভ্রমণ প্ল্যান`, text, `${location.origin}/travel/explore?district=${district}`);
    if (r !== 'shared') setMsg(r === 'copied' ? 'প্ল্যান কপি হয়েছে, মেসেঞ্জার বা হোয়াটসঅ্যাপে পেস্ট করুন' : 'কপি করা গেল না');
    setTimeout(() => setMsg(''), 3500);
  };
  return (
    <section className="mt-14" aria-labelledby="plan">
      <Title id="plan" sub="কাছাকাছি জায়গাগুলো একদিনে রেখে পথ সাজানো হয়। যেটা চান না বাদ দিন, প্ল্যান নিজে বদলে যাবে।">দিন ধরে প্ল্যান</Title>
      <div className={card}>
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <label className={label}>কোন জেলা<DistrictSelect value={district} onChange={onDistrict} /></label>
          <div>
            <span className={label}>কত দিন</span>
            <div className="mt-1 flex gap-1.5" role="group" aria-label="কত দিন">
              {[1, 2, 3, 4, 5].map((x) => (
                <button key={x} type="button" onClick={() => onDays(x)} aria-pressed={n === x} className={`h-12 w-12 rounded-xl text-base font-bold ${n === x ? 'btn-gradient' : 'border border-line'}`}>{bnNum(x)}</button>
              ))}
            </div>
          </div>
        </div>
        <label className="mt-4 flex min-h-11 items-center gap-3 text-sm font-semibold">
          <input type="checkbox" checked={useMine} disabled={!saved.length} onChange={(e) => setMine(e.target.checked)} className="h-5 w-5 accent-[#3b82f6]" />
          {saved.length ? `শুধু আমার তালিকার ${bnNum(saved.length)}টি বই দিয়ে সাজান` : 'বই খুলে “আমার তালিকায় রাখুন” চাপলে সেগুলো দিয়েও প্ল্যান হবে'}
        </label>
        {plan.days.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-overlay p-4 text-sm">সব জায়গা বাদ পড়ে গেছে, অথবা এই মাসে এখানে যাওয়া এড়ানো ভালো। <button type="button" className="font-bold underline" onClick={() => setSkip([])}>আবার সাজান</button></p>
        ) : (
          <ol className="mt-4 grid gap-4 lg:grid-cols-3">
            {plan.days.map((day, i) => (
              <li key={i} className="flex flex-col rounded-2xl border border-line bg-cream p-3">
                <p className="px-2 text-base font-extrabold">দিন {bnNum(i + 1)}</p>
                <ul className="mt-1 flex-1">
                  {day.stops.map((s) => (
                    <li key={s.p.id} className="flex items-center">
                      <div className="min-w-0 flex-1"><BookRow p={s.p} onBook={onBook} right={<span className="text-xs text-ink-soft">{s.km < 1 ? '' : `প্রায় ${bnNum(s.km)} কিমি`}</span>} /></div>
                      <button type="button" onClick={() => setSkip((x) => [...x, s.p.id])} aria-label={`${s.p.name} বাদ দিন`} className="h-11 w-9 shrink-0 text-ink-soft">✕</button>
                    </li>
                  ))}
                </ul>
                <a href={routeLink(d, day)} target="_blank" rel="noreferrer" className="mt-2 flex min-h-11 items-center justify-center rounded-xl bg-overlay text-sm font-bold">গুগল ম্যাপে পথ দেখুন</a>
              </li>
            ))}
          </ol>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" onClick={share} disabled={!plan.days.length} className="btn-gradient min-h-11 rounded-full px-5 text-sm font-bold">প্ল্যান শেয়ার করুন</button>
          {plan.left.length > 0 && <p className="text-sm text-ink-soft">সময়ে কুলায়নি: {plan.left.slice(0, 4).map((p) => p.name).join(', ')}{plan.left.length > 4 ? ' …' : ''}</p>}
          <span role="status" className="text-sm font-semibold text-teal-glow">{msg}</span>
        </div>
        <p className="mt-3 text-xs text-ink-soft">দূরত্ব আনুমানিক, আর দিনে প্রায় ৮ ঘণ্টা ঘোরা ধরে ভাগ করা। খোলার সময় আর ছুটির দিন যাওয়ার আগে জেনে নিন।{family && ' পরিবারের প্ল্যানে কঠিন ট্রেইল রাখা হয়নি।'} যেখানে এখন পর্যটক যাওয়া বন্ধ, সেগুলো প্ল্যানে আসে না।</p>
      </div>
    </section>
  );
}

function Holidays({ today, onBook }: { today: string; onBook(id: string): void }) {
  const rows = useMemo(() => (today ? longBreaks(today).slice(0, 6) : []), [today]);
  if (!rows.length) return null;
  return (
    <section className="mt-14" aria-labelledby="holiday">
      <Title id="holiday" sub="সরকারি ছুটির সঙ্গে শুক্র-শনি মিলে টানা তিন দিন বা তার বেশি।">সামনের লম্বা ছুটি</Title>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((b, i) => (
          <li key={b.from} className={card}>
            <p className="text-3xl font-extrabold text-gradient">{bnNum(b.days)} দিন</p>
            <p className="mt-1 text-lg font-extrabold">{bnDate(b.from)} থেকে {bnDate(b.to)}</p>
            <p className="mt-1 text-sm text-ink-soft">{b.names.join(', ')}{b.moon ? ' (চাঁদ দেখে এক দিন এদিক-ওদিক হতে পারে)' : ''}</p>
            <p className="mt-3 text-sm font-bold">তখন ভালো</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {suggest(Number(b.from.slice(5, 7)), 3, i * 3).map((p) => (
                <button key={p.id} type="button" onClick={() => onBook(p.id)} className="min-h-10 rounded-full bg-overlay px-3 text-sm font-semibold">{KINDS[p.kind].emoji} {p.name}</button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-ink-soft">২০২৭ সালের সরকারি ছুটির তালিকা থেকে। <a href={HOLIDAY_SOURCE} target="_blank" rel="noreferrer" className="underline">তালিকার খবর</a></p>
    </section>
  );
}

function Catalogue({ month, saved, onSave, onBook }: { month: number; saved: string[]; onSave(id: string): void; onBook(id: string): void }) {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<Kind | ''>('');
  const [n, setN] = useState(12);
  const [mine, setMine] = useState(false);
  useEffect(() => setN(12), [q, kind, mine]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return PLACES.filter((p) => (!kind || p.kind === kind) && (!mine || saved.includes(p.id)) && (!s || `${p.name} ${whereOf(p)} ${KINDS[p.kind].name}`.toLowerCase().includes(s)));
  }, [q, kind, mine, saved]);
  return (
    <section className="mt-14" aria-labelledby="books">
      <Title id="books" sub="থ্রিডি ছাড়াই সব বই, একই লেখা আর ছবি।">সব বইয়ের তালিকা</Title>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="জায়গা বা জেলার নাম লিখুন" aria-label="বই খুঁজুন" className="min-h-12 w-full rounded-2xl border border-line bg-surface px-4 text-base text-ink" />
      <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <button type="button" onClick={() => { setKind(''); setMine(false); }} aria-pressed={!kind && !mine} className={chip(!kind && !mine)}>সব</button>
        {saved.length > 0 && <button type="button" onClick={() => setMine(!mine)} aria-pressed={mine} className={chip(mine)}>আমার তালিকা ({bnNum(saved.length)})</button>}
        {(Object.keys(KINDS) as Kind[]).map((k) => (
          <button key={k} type="button" onClick={() => setKind(kind === k ? '' : k)} aria-pressed={kind === k} className={chip(kind === k)}>{KINDS[k].emoji} {KINDS[k].name}</button>
        ))}
      </div>
      <p className="mt-3 text-sm text-ink-soft" role="status">{bnNum(rows.length)}টি বই</p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.slice(0, n).map((p) => (
          <li key={p.id} className="flex overflow-hidden rounded-2xl border border-line bg-surface">
            <span className="flex w-10 shrink-0 items-center justify-center text-xl" style={{ background: `linear-gradient(90deg, ${KINDS[p.kind].color}, ${KINDS[p.kind].color}cc)` }} aria-hidden>{KINDS[p.kind].emoji}</span>
            <div className="flex min-w-0 flex-1 flex-col p-4">
              <button type="button" onClick={() => onBook(p.id)} className="text-left">
                <span className="block text-lg font-extrabold leading-snug">{p.name}</span>
                <span className="block text-xs text-ink-soft">{whereOf(p)}{isClosed(p.id) ? <span className="font-bold" style={{ color: 'var(--chip-amber-tx)' }}> · এখন বন্ধ</span> : seasonOf(p, month) === 'best' ? <span className="font-bold text-teal-glow"> · এই মাসে ভালো</span> : ''}</span>
                <span className="mt-2 block text-sm leading-relaxed">{p.about}</span>
              </button>
              <div className="mt-auto flex gap-2 pt-3">
                <button type="button" onClick={() => onBook(p.id)} className="min-h-10 rounded-full bg-overlay px-4 text-sm font-bold">বই খুলুন</button>
                <button type="button" onClick={() => onSave(p.id)} aria-pressed={saved.includes(p.id)} className="min-h-10 rounded-full px-3 text-sm font-bold text-brand">{saved.includes(p.id) ? '✓ তালিকায়' : '＋ তালিকায়'}</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {!rows.length && <p className="mt-4 rounded-2xl bg-overlay p-6 text-center text-sm">এই নামে কোনো বই নেই। জায়গাটা চেনা থাকলে <Link href="/travel" className="font-bold underline">ভ্রমণ গাইডে যোগ করুন</Link>।</p>}
      {rows.length > n && <button type="button" onClick={() => setN(n + 24)} className="mx-auto mt-5 block min-h-12 rounded-full border border-line px-6 text-sm font-bold">আরও দেখুন</button>}
    </section>
  );
}

function Safety() {
  const nums = [
    ['জাতীয় জরুরি সেবা', '999'],
    ['ট্যুরিস্ট পুলিশ', '01320222222'],
    ['স্বাস্থ্য বাতায়ন', '16263'],
    ['নারী ও শিশু সহায়তা', '109'],
  ];
  return (
    <section className="mt-14" aria-labelledby="safe">
      <Title id="safe">ঘোরার সময় হাতের কাছে রাখুন</Title>
      <div className="grid gap-4 lg:grid-cols-2">
        <ul className="grid grid-cols-2 gap-3">
          {nums.map(([t, no]) => (
            <li key={no}>
              <a href={`tel:${no}`} className="block h-full rounded-2xl border border-line bg-surface p-4">
                <span className="block text-sm text-ink-soft">{t}</span>
                <span className="mt-1 block text-lg font-extrabold sm:text-xl">{bnNum(no.length > 6 ? `${no.slice(0, 5)}-${no.slice(5)}` : no)}</span>
              </a>
            </li>
          ))}
        </ul>
        <div className={card}>
          <ul className="list-disc space-y-2 pl-5 text-[15px] leading-relaxed">
            <li>সৈকতে লাল পতাকা থাকলে পানিতে নামবেন না।</li>
            <li>নৌকা বা ট্রলারে লাইফ জ্যাকেট পরুন।</li>
            <li>পাহাড় আর গভীর বনে অনুমতি ও স্থানীয় গাইড লাগে কি না আগে জেনে নিন।</li>
            <li>কোথায় যাচ্ছেন, কবে ফিরবেন, বাড়িতে জানিয়ে রাখুন।</li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/sos" className="btn-danger flex min-h-11 items-center rounded-full px-5 text-sm font-bold">SOS খুলুন</Link>
            <Link href="/health" className="flex min-h-11 items-center rounded-full border border-line px-5 text-sm font-bold">কাছের হাসপাতাল</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Sources() {
  const a = (href: string, t: string) => <a href={href} target="_blank" rel="noreferrer" className="underline">{t}</a>;
  return (
    <details className="mt-14 rounded-2xl border border-line bg-surface p-4 sm:p-6">
      <summary className="min-h-8 cursor-pointer text-base font-extrabold">তথ্যগুলো কোথা থেকে আসে</summary>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-soft">
        <li>বইয়ের ভেতরের লেখা ও ছবি: {a('https://bn.wikipedia.org', 'বাংলা উইকিপিডিয়া')} আর উইকিমিডিয়া কমন্স, বই খোলার সময় সরাসরি আসে। লেখার লাইসেন্স CC BY-SA 4.0, ছবির লাইসেন্স ছবির নিচে।</li>
        <li>জায়গার অবস্থান: © {a('https://www.openstreetmap.org/copyright', 'OpenStreetMap')} অবদানকারীরা (ODbL)। যেখানে সঠিক বিন্দু পাইনি, সেখানে কাছের শহর ধরা।</li>
        <li>জেলার সীমানা: {a('https://data.humdata.org/dataset/cod-ab-bgd', 'বাংলাদেশ পরিসংখ্যান ব্যুরো ও OCHA')} (CC BY-IGO), সহজ করে আঁকা।</li>
        <li>বাসভাড়া: সরকারি কিলোমিটার-হার, {FARE_DATE} থেকে চালু। {a(FARE_SOURCE, 'বিডিনিউজ২৪')}।</li>
        <li>ছুটি: ২০২৭ সালের সরকারি তালিকা। {a(HOLIDAY_SOURCE, 'যুগান্তর')}।</li>
        <li>ট্রেনভাড়া: <A s={TRAIN_SRC[0]} />, <A s={TRAIN_SRC[1]} />। বিমানভাড়া: <A s={AIR_SRC} />।</li>
        <li>উৎসব, ট্রেইল আর ভ্রমণের নিষেধাজ্ঞা: প্রতিটার নিচে আলাদা উৎস দেওয়া। পূর্ণিমার কয়েকটা তারিখ আমাদের হিসাব।</li>
        <li>ট্যুরিস্ট পুলিশের নম্বর: {a('https://bangladeshmonitor.com.bd/en/bangladesh-tourist-police-launches-247-helpline-for-travellers', 'বাংলাদেশ মনিটর')}।</li>
        <li>ছোট পরিচিতি, মাসের নিয়ম আর থ্রিডি ঘর: জনতার কথার নিজের তৈরি।</li>
      </ul>
    </details>
  );
}
