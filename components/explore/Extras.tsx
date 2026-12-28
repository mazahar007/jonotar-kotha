'use client';

import { useEffect, useMemo, useState } from 'react';
import { InstallAppButton } from '@/components/PwaClient';
import { DISTRICT, KINDS, PLACE } from '@/lib/explore/data';
import { FESTIVALS, FEST_KINDS, GROUPS, HARD_BOOKS, LEVELS, NOTICE, TRAILS, type Festival, type FestKind, type Group, type Level } from '@/lib/explore/guide';
import { canKeep, dropKept, keepBooks, keepPage, keptOn } from '@/lib/explore/offline';
import { MONTHS, MONTHS_SHORT, balances, forGroup, roomsOf, settle, type Spend, type TripPrefs } from '@/lib/explore/plan';
import { bnNum } from '@/lib/time';
import { A, Num, Title, bnDate, card, chip, field, label, money } from './ui';
import { read, shareText, write } from './useTrip';

const scroller = 'no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0';

/* ------------------------------ who is going ------------------------------ */

export function Companions({ month, prefs, setPrefs, onBook }: { month: number; prefs: TripPrefs; setPrefs(p: Partial<TripPrefs>): void; onBook(id: string): void }) {
  const g = GROUPS[prefs.group];
  const rooms = roomsOf(prefs);
  const kids = Math.min(prefs.kids, prefs.people - 1);
  const adults = prefs.people - kids;
  const list = useMemo(() => forGroup(g.kinds, month, prefs.group === 'friends' ? [] : HARD_BOOKS), [g, month, prefs.group]);
  const choose = (group: Group) =>
    setPrefs(group === 'solo' ? { group, people: 1, kids: 0 } : group === 'family' ? { group, people: Math.max(3, prefs.people), kids: Math.max(1, prefs.group === 'family' ? prefs.kids : 1) } : { group, people: Math.max(2, prefs.people), kids: 0 });
  return (
    <section className="mt-14" aria-labelledby="who">
      <Title id="who" sub="বেছে নিলে রুমের সংখ্যা, নিচের বাজেট আর দিনের প্ল্যান সেই মতো বদলে যাবে।">কার সঙ্গে যাচ্ছেন</Title>
      <div className={card} data-testid="who">
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="কার সঙ্গে">
          {(Object.keys(GROUPS) as Group[]).map((k) => (
            <button key={k} type="button" onClick={() => choose(k)} aria-pressed={prefs.group === k} className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl text-base font-extrabold ${prefs.group === k ? 'btn-gradient' : 'border border-line bg-cream'}`}>
              <span className="text-2xl" aria-hidden>{GROUPS[k].emoji}</span>
              {GROUPS[k].name}
            </button>
          ))}
        </div>
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          <div>
            {prefs.group === 'friends' && (
              <div className="grid grid-cols-2 gap-3">
                <Num text="কতজন" value={prefs.people} min={2} max={40} onChange={(people) => setPrefs({ people })} />
                <Num text="এক রুমে কতজন" value={prefs.share} min={1} max={6} onChange={(share) => setPrefs({ share })} />
              </div>
            )}
            {prefs.group === 'family' && (
              <div className="grid grid-cols-2 gap-3">
                <Num text="বড় কতজন" value={adults} min={1} max={30} onChange={(n) => setPrefs({ people: n + kids })} />
                <Num text="ছোট কতজন" value={kids} min={0} max={10} onChange={(n) => setPrefs({ people: adults + n, kids: n })} />
              </div>
            )}
            <p className={`${prefs.group === 'solo' ? '' : 'mt-4'} rounded-2xl bg-overlay px-4 py-3`} role="status">
              <span className="block text-lg font-extrabold">{bnNum(rooms)}টা রুম লাগবে</span>
              <span className="block text-sm text-ink-soft">
                {prefs.group === 'solo' ? 'একজনে এক রুম' : prefs.group === 'friends' ? `${bnNum(prefs.people)} জন, এক রুমে সর্বোচ্চ ${bnNum(prefs.share)} জন` : 'দুইজন বড় মানুষে এক রুম, সঙ্গে সর্বোচ্চ দুইজন ছোট। ছোটদের খাবার অর্ধেক ধরা'}
              </span>
            </p>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-[15px] leading-relaxed">
              {g.tips.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </div>
          <div>
            <p className="text-base font-extrabold">{MONTHS[month - 1]} মাসে {prefs.group === 'solo' ? 'একা' : prefs.group === 'friends' ? 'বন্ধুদের নিয়ে' : 'পরিবার নিয়ে'} ঘোরার মতো</p>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {list.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => onBook(p.id)} className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-line bg-cream px-3 py-2 text-left">
                    <span className="text-xl" aria-hidden>{KINDS[p.kind].emoji}</span>
                    <span className="min-w-0"><span className="block text-[15px] font-bold leading-snug">{p.name}</span><span className="block text-xs text-ink-soft">{DISTRICT[p.d].name}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------ festivals ------------------------------ */

const when = (f: Festival, today: string) => (f.date && (f.end ?? f.date) >= today ? `${bnDate(f.date)}${f.end ? ` থেকে ${bnDate(f.end)}` : ''} ${bnNum(f.date.slice(0, 4))}` : null);

export function Festivals({ today, month, onBook }: { today: string; month: number; onBook(id: string): void }) {
  // starts on the page's month until the visitor picks another here (0 = the whole year)
  const [own, setOwn] = useState<number | null>(null);
  const [kind, setKind] = useState<FestKind | ''>('');
  const [d, setD] = useState('');
  const m = own ?? month;
  const rows = useMemo(
    () => FESTIVALS.filter((f) => (!m || f.months.includes(m)) && (!kind || f.kind === kind) && (!d || f.d === d)).sort((a, b) => (m ? 0 : a.months[0] - b.months[0]) || (a.date ?? '9').localeCompare(b.date ?? '9')),
    [m, kind, d]
  );
  const districts = useMemo(() => [...new Set(FESTIVALS.map((f) => f.d).filter(Boolean) as string[])].map((x) => DISTRICT[x]).sort((a, b) => a.name.localeCompare(b.name, 'bn')), []);
  return (
    <section className="mt-14" aria-labelledby="fest">
      <Title id="fest" sub="কোন মাসে কোথায় কোন মেলা বা উৎসব, সেটা ধরেও ঘোরা সাজানো যায়।">উৎসবের ক্যালেন্ডার</Title>
      <div className={scroller} role="group" aria-label="উৎসবের মাস">
        <button type="button" onClick={() => setOwn(0)} aria-pressed={m === 0} className={chip(m === 0)}>সারা বছর</button>
        {MONTHS_SHORT.map((t, i) => <button key={t} type="button" onClick={() => setOwn(i + 1)} aria-pressed={m === i + 1} aria-label={MONTHS[i]} className={chip(m === i + 1)}>{t}</button>)}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_14rem] sm:items-end">
        <div className={scroller} role="group" aria-label="উৎসবের ধরন">
          {(Object.keys(FEST_KINDS) as FestKind[]).map((k) => <button key={k} type="button" onClick={() => setKind(kind === k ? '' : k)} aria-pressed={kind === k} className={chip(kind === k)}>{FEST_KINDS[k].emoji} {FEST_KINDS[k].name}</button>)}
        </div>
        <label className={label}>জেলা
          <select value={d} onChange={(e) => setD(e.target.value)} className={field}>
            <option value="">সব জেলা</option>
            {districts.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
      </div>
      <p className="mt-4 text-sm text-ink-soft" role="status">{m ? `${MONTHS[m - 1]} মাসে ` : 'সারা বছরে '}{bnNum(rows.length)}টি উৎসব</p>
      <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="festivals">
        {rows.map((f) => {
          const day = when(f, today);
          return (
            <li key={f.id} className="flex flex-col rounded-3xl border border-line bg-surface p-5">
              <p className="text-xs font-semibold text-ink-soft">{FEST_KINDS[f.kind].emoji} {FEST_KINDS[f.kind].name}</p>
              <h3 className="mt-1 text-xl font-extrabold leading-snug">{f.name}</h3>
              <p className="mt-1 text-base font-extrabold text-teal-glow">{day ?? f.rule}</p>
              {day && <p className="text-xs text-ink-soft">{f.rule}</p>}
              <p className="mt-2 text-sm font-semibold">📍 {f.where}</p>
              <p className="mt-1 text-sm leading-relaxed">{f.about}</p>
              {f.moon && day && <p className="mt-2 text-xs text-ink-soft">চাঁদ বা তিথি ধরে এক দিন এদিক-ওদিক হতে পারে।</p>}
              {f.note && <p className="mt-2 rounded-xl px-3 py-2 text-xs font-semibold" style={{ background: 'var(--chip-amber-bg)', color: 'var(--chip-amber-tx)' }}>{f.note}</p>}
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3 text-xs text-ink-soft">
                {f.book ? <button type="button" onClick={() => onBook(f.book!)} className="min-h-11 rounded-full bg-overlay px-4 text-sm font-bold text-ink">কাছেই {PLACE[f.book].name}</button> : <span />}
                <span>উৎস: <A s={f.src} /></span>
              </div>
            </li>
          );
        })}
      </ul>
      {!rows.length && <p className="rounded-2xl bg-overlay p-6 text-center text-sm">এই বাছাইয়ে আমাদের তালিকায় কিছু নেই। মাস বা ধরন বদলে দেখুন।</p>}
      <p className="mt-3 text-xs text-ink-soft">মেলার তারিখ আয়োজকেরা বদলাতে পারেন, বের হওয়ার আগে স্থানীয়ভাবে মিলিয়ে নিন।</p>
    </section>
  );
}

/* ------------------------------ trails ------------------------------ */

const LEVEL_COLOR: Record<Level, string> = { easy: '#0f9f76', medium: '#d97706', hard: '#dc2626' };

export function Trails({ month, onBook }: { month: number; onBook(id: string): void }) {
  const [level, setLevel] = useState<Level | ''>('');
  const [now, setNow] = useState(false);
  const shut = (id?: string) => !!id && NOTICE[id]?.level === 'closed';
  const rows = TRAILS.filter((t) => (!level || t.level === level) && (!now || (t.months.includes(month) && !shut(t.book)))).sort((a, b) => Number(shut(a.book)) - Number(shut(b.book)));
  return (
    <section className="mt-14" aria-labelledby="trail">
      <Title id="trail" sub="হেঁটে যাওয়ার পথ: কতটা কঠিন, কত সময় লাগে, কখন যাবেন আর অনুমতি লাগে কি না।">ট্রেকিং ট্রেইল</Title>
      <div className={scroller} role="group" aria-label="কতটা কঠিন">
        <button type="button" onClick={() => setLevel('')} aria-pressed={!level} className={chip(!level)}>সব</button>
        {(Object.keys(LEVELS) as Level[]).map((l) => <button key={l} type="button" onClick={() => setLevel(l)} aria-pressed={level === l} className={chip(level === l)}>{LEVELS[l]}</button>)}
        <button type="button" onClick={() => setNow(!now)} aria-pressed={now} className={chip(now)}>শুধু {MONTHS[month - 1]} মাসে ভালো</button>
      </div>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="trails">
        {rows.map((t) => {
          const n = t.book ? NOTICE[t.book] : undefined;
          const closed = n?.level === 'closed';
          return (
            <li key={t.id} className="flex flex-col rounded-3xl border border-line bg-surface p-5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-xl font-extrabold leading-snug">{t.name}</h3>
                <span className="shrink-0 rounded-full px-3 py-1 text-xs font-extrabold text-white" style={{ background: closed ? '#475569' : LEVEL_COLOR[t.level] }}>{closed ? 'এখন বন্ধ' : LEVELS[t.level]}</span>
              </div>
              <p className="text-sm text-ink-soft">{DISTRICT[t.d].name}{t.months.includes(month) && !closed && <span className="font-bold text-teal-glow"> · এই মাসে ভালো</span>}</p>
              {closed && <p className="mt-3 rounded-xl px-3 py-2 text-sm font-semibold" style={{ background: 'var(--chip-amber-bg)', color: 'var(--chip-amber-tx)' }}>{n!.text}</p>}
              <dl className="mt-3 space-y-1.5 text-sm leading-relaxed">
                <div><dt className="inline font-extrabold">সময়: </dt><dd className="inline">{t.time}{t.guess && <span className="text-ink-soft"> (আমাদের ধারণা)</span>}</dd></div>
                <div><dt className="inline font-extrabold">কখন: </dt><dd className="inline">{t.season}</dd></div>
                {!closed && <div><dt className="inline font-extrabold">অনুমতি: </dt><dd className="inline">{t.permit}</dd></div>}
                <div><dt className="inline font-extrabold">সাবধান: </dt><dd className="inline">{t.care}</dd></div>
              </dl>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3 text-xs text-ink-soft">
                {t.book ? <button type="button" onClick={() => onBook(t.book!)} className="min-h-11 rounded-full bg-overlay px-4 text-sm font-bold text-ink">বই খুলুন</button> : <span />}
                <span>উৎস: <A s={closed ? n!.src : t.src} /></span>
              </div>
            </li>
          );
        })}
      </ul>
      {!rows.length && <p className="mt-4 rounded-2xl bg-overlay p-6 text-center text-sm">এই বাছাইয়ে কোনো ট্রেইল নেই।</p>}
      <p className="mt-3 text-xs leading-relaxed text-ink-soft">সহজ, মাঝারি, কঠিন: উৎসের বর্ণনা পড়ে আমাদের বিচার। পাহাড় আর বনে নিয়ম হুট করে বদলায়, বের হওয়ার আগে জেলা প্রশাসন বা বন বিভাগে জেনে নিন।</p>
    </section>
  );
}

/* ------------------------------ splitting costs ------------------------------ */

const SPLIT = 'jk_explore_split';
interface Book {
  names: string[];
  list: Spend[];
}
const isBook = (x: unknown): x is Book => {
  const b = x as Book;
  return !!b && Array.isArray(b.names) && b.names.length > 1 && b.names.every((n) => typeof n === 'string') && Array.isArray(b.list) && b.list.every((s) => Number.isInteger(s.amount) && s.by < b.names.length && Array.isArray(s.who) && s.who.every((w) => w < b.names.length));
};

export function Split() {
  const [b, setB] = useState<Book>({ names: ['আমি', 'বন্ধু ১'], list: [] });
  const [name, setName] = useState('');
  const [what, setWhat] = useState('');
  const [amount, setAmount] = useState('');
  const [by, setBy] = useState(0);
  const [out, setOut] = useState<number[]>([]);
  const [msg, setMsg] = useState('');
  const [sure, setSure] = useState(false);
  useEffect(() => {
    const x = read(SPLIT);
    if (isBook(x)) setB(x);
  }, []);
  const save = (n: Book) => {
    setB(n);
    write(SPLIT, n);
  };
  const say = (t: string) => {
    setMsg(t);
    setTimeout(() => setMsg(''), 3500);
  };
  const bal = balances(b.names.length, b.list);
  const pay = settle(bal);
  const total = b.list.reduce((s, x) => s + x.amount, 0);
  const sum = Math.round(Number(amount));
  const who = b.names.map((_, i) => i).filter((i) => !out.includes(i));

  const addName = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim().slice(0, 24);
    if (!n) return;
    if (b.names.includes(n)) return say('এই নাম আগেই আছে');
    save({ ...b, names: [...b.names, n] });
    setName('');
  };
  const dropName = (i: number) => {
    if (b.list.some((s) => s.by === i || s.who.includes(i))) return say(`${b.names[i]} একটা খরচে আছে, আগে সেটা মুছুন`);
    const mv = (x: number) => (x > i ? x - 1 : x);
    save({ names: b.names.filter((_, x) => x !== i), list: b.list.map((s) => ({ ...s, by: mv(s.by), who: s.who.map(mv) })) });
    setBy(0);
    setOut([]);
  };
  const addSpend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!(sum > 0) || sum > 10000000) return say('টাকার অঙ্কটা লিখুন');
    if (!who.length) return say('কার কার জন্য খরচ, অন্তত একজন বাছুন');
    save({ ...b, list: [...b.list, { id: Date.now(), what: what.trim().slice(0, 60) || 'খরচ', amount: sum, by, who }] });
    setWhat('');
    setAmount('');
    setOut([]);
  };
  const share = async () => {
    const text = ['ভ্রমণের খরচ', ...b.list.map((s) => `${s.what}: ${money(s.amount)} (দিয়েছেন ${b.names[s.by]})`), `মোট ${money(total)}`, '', ...(pay.length ? pay.map((p) => `${b.names[p.from]} দেবেন ${b.names[p.to]}কে ${money(p.amount)}`) : ['কারও কাছে কারও পাওনা নেই'])].join('\n');
    const r = await shareText('ভ্রমণের খরচ', text, `${location.origin}/travel/explore#split`);
    if (r !== 'shared') say(r === 'copied' ? 'হিসাব কপি হয়েছে, গ্রুপে পেস্ট করুন' : 'কপি করা গেল না');
  };
  return (
    <section className="mt-14" aria-labelledby="split">
      <Title id="split" sub="কে কত দিল লিখে রাখুন, শেষে কে কাকে কত দেবে বলে দেবে। হিসাব শুধু আপনার এই ফোনেই থাকে।">খরচ ভাগ করুন</Title>
      <div className={`${card} grid gap-6 lg:grid-cols-2`} data-testid="split">
        <div>
          <p className="text-base font-extrabold">দলে কারা</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {b.names.map((n, i) => (
              <li key={n} className="flex items-center rounded-full bg-overlay pl-4 text-sm font-bold">
                {n}
                {b.names.length > 2 ? <button type="button" onClick={() => dropName(i)} aria-label={`${n} বাদ দিন`} className="h-11 w-10 text-ink-soft">✕</button> : <span className="h-11 w-4" />}
              </li>
            ))}
          </ul>
          <form onSubmit={addName} className="mt-3 flex gap-2">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="আরেকজনের নাম" aria-label="আরেকজনের নাম" maxLength={24} className={`${field} mt-0 flex-1`} />
            <button type="submit" className="min-h-12 rounded-xl border border-line px-4 text-sm font-bold">যোগ করুন</button>
          </form>

          <form onSubmit={addSpend} className="mt-6 grid grid-cols-2 gap-3 border-t border-line pt-5">
            <label className={`${label} col-span-2`}>কিসের খরচ<input value={what} onChange={(e) => setWhat(e.target.value)} placeholder="যেমন: দুপুরের খাবার" maxLength={60} className={field} /></label>
            <label className={label}>কত টাকা<input type="number" inputMode="numeric" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} className={field} /></label>
            <label className={label}>কে দিয়েছেন
              <select value={by} onChange={(e) => setBy(Number(e.target.value))} className={field}>{b.names.map((n, i) => <option key={n} value={i}>{n}</option>)}</select>
            </label>
            <fieldset className="col-span-2">
              <legend className={label}>কার কার জন্য</legend>
              <div className="mt-1 flex flex-wrap gap-2">
                {b.names.map((n, i) => {
                  const on = !out.includes(i);
                  return <button key={n} type="button" aria-pressed={on} onClick={() => setOut(on ? [...out, i] : out.filter((x) => x !== i))} className={`min-h-11 rounded-full px-4 text-sm font-bold ${on ? 'border border-brand bg-brand/10 text-brand' : 'border border-line text-ink-soft line-through'}`}>{n}</button>;
                })}
              </div>
            </fieldset>
            <button type="submit" className="btn-gradient col-span-2 min-h-12 rounded-full text-base font-bold">খরচ যোগ করুন</button>
          </form>
        </div>

        <div className="flex flex-col">
          <p className="flex items-baseline justify-between gap-3"><span className="text-base font-extrabold">মোট খরচ</span><span className="text-2xl font-extrabold text-teal-glow">{money(total)}</span></p>
          {b.list.length === 0 ? (
            <p className="mt-3 rounded-2xl bg-overlay p-4 text-sm text-ink-soft">এখনো কিছু লেখা হয়নি। বাসভাড়া দিয়ে শুরু করতে পারেন।</p>
          ) : (
            <>
              <ul className="mt-2 divide-y divide-[var(--line)]">
                {b.list.map((s) => (
                  <li key={s.id} className="flex items-center gap-3 py-1.5">
                    <span className="min-w-0 flex-1"><span className="block text-[15px] font-bold leading-snug">{s.what}</span><span className="block text-xs text-ink-soft">{b.names[s.by]} দিয়েছেন, {s.who.length === b.names.length ? 'সবার জন্য' : `${s.who.map((w) => b.names[w]).join(', ')}-এর জন্য`}</span></span>
                    <span className="text-sm font-extrabold">{money(s.amount)}</span>
                    <button type="button" onClick={() => save({ ...b, list: b.list.filter((x) => x.id !== s.id) })} aria-label={`${s.what} মুছুন`} className="h-11 w-9 shrink-0 text-ink-soft">✕</button>
                  </li>
                ))}
              </ul>
              <div className="mt-4 rounded-2xl bg-overlay p-4" role="status" data-testid="settle">
                <p className="text-base font-extrabold">{pay.length ? 'কে কাকে দেবে' : 'সবার হিসাব সমান'}</p>
                <ul className="mt-1 space-y-1">
                  {pay.map((p) => <li key={`${p.from}-${p.to}`} className="flex justify-between gap-3 text-[15px]"><span>{b.names[p.from]} → {b.names[p.to]}</span><span className="font-extrabold">{money(p.amount)}</span></li>)}
                </ul>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button type="button" onClick={share} className="btn-gradient min-h-11 rounded-full px-5 text-sm font-bold">হিসাব শেয়ার করুন</button>
                {sure ? (
                  <>
                    <button type="button" onClick={() => { save({ ...b, list: [] }); setSure(false); }} className="btn-danger min-h-11 rounded-full px-5 text-sm font-bold">হ্যাঁ, সব মুছুন</button>
                    <button type="button" onClick={() => setSure(false)} className="min-h-11 rounded-full px-4 text-sm font-bold">থাক</button>
                  </>
                ) : (
                  <button type="button" onClick={() => setSure(true)} className="min-h-11 rounded-full px-4 text-sm font-bold text-ink-soft">নতুন হিসাব</button>
                )}
              </div>
            </>
          )}
          <p role="status" className="mt-3 min-h-5 text-sm font-semibold text-teal-glow">{msg}</p>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------ without internet ------------------------------ */

export function Offline({ saved }: { saved: string[] }) {
  const [can, setCan] = useState<boolean | null>(null);
  const [since, setSince] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [ios, setIos] = useState(false);
  useEffect(() => {
    setCan(canKeep());
    setSince(keptOn());
    setIos(/iPhone|iPad/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches);
    // someone who kept the page gets its newest version kept too, quietly
    if (canKeep() && keptOn() && navigator.onLine) {
      const t = setTimeout(() => keepPage().then(() => setSince(keptOn())).catch(() => {}), 6000);
      return () => clearTimeout(t);
    }
  }, []);
  const keep = async () => {
    setMsg('');
    setBusy('পাতা রাখা হচ্ছে…');
    try {
      await keepPage();
      let n = 0;
      if (saved.length) n = await keepBooks(saved, (i) => setBusy(`বই রাখা হচ্ছে, ${bnNum(i)}/${bnNum(saved.length)}`));
      setSince(keptOn() || new Date().toISOString());
      setMsg(saved.length ? `হয়ে গেছে। ইন্টারনেট ছাড়াই এই পাতা, থ্রিডি আর ${bnNum(n)}টা বই খুলবে।${n < saved.length ? ` ${bnNum(saved.length - n)}টা বইয়ের লেখা আনা যায়নি।` : ''}` : 'হয়ে গেছে। ইন্টারনেট ছাড়াই এই পাতা আর থ্রিডি খুলবে। বইয়ের লেখাও রাখতে চাইলে আগে বইগুলো আমার তালিকায় নিন।');
    } catch {
      setMsg('রাখা গেল না। ইন্টারনেট আর ফোনের জায়গা দেখে আবার চেষ্টা করুন।');
    }
    setBusy('');
  };
  return (
    <section className="mt-14" aria-labelledby="offline">
      <Title id="offline" sub="পাহাড়ে বা চরে নেটওয়ার্ক থাকে না। যাওয়ার আগে ফোনে রেখে দিন।">ইন্টারনেট ছাড়া চালান</Title>
      <div className={`${card} grid gap-5 lg:grid-cols-2`} data-testid="offline">
        <div>
          {can === false ? (
            <p className="text-sm leading-relaxed">এই ব্রাউজারে পাতা রেখে দেওয়া যায় না। ক্রোম বা সাফারিতে খুলে দেখুন।</p>
          ) : (
            <>
              <button type="button" onClick={keep} disabled={!!busy || !can} className="btn-gradient min-h-12 rounded-full px-6 text-base font-bold">{busy || (since ? 'আবার নতুন করে রাখুন' : 'ফোনে রেখে দিন')}</button>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">{since ? `শেষ রাখা হয়েছে ${bnDate(since)}।` : 'এক-দুই এমবি জায়গা লাগে, ছবিসহ বই রাখলে আরও কিছু।'} আমার তালিকায় এখন {bnNum(saved.length)}টা বই।</p>
              <p role="status" className="mt-2 text-sm font-semibold text-teal-glow">{msg}</p>
              {since && !busy && <button type="button" onClick={() => dropKept().then(() => { setSince(''); setMsg('ফোন থেকে সরানো হয়েছে।'); })} className="mt-1 min-h-11 text-sm font-bold text-ink-soft underline">ফোন থেকে সরান</button>}
            </>
          )}
        </div>
        <div className="space-y-3">
          <InstallAppButton />
          <p className="text-sm leading-relaxed text-ink-soft">
            {ios ? 'আইফোনে অ্যাপের মতো রাখতে সাফারির শেয়ার বোতামে চাপ দিয়ে “Add to Home Screen” বাছুন।' : 'অ্যাপের মতো রাখতে ব্রাউজারের মেনু থেকে “Install app” বা “Add to Home screen” বাছুন।'}
          </p>
          <p className="text-sm leading-relaxed text-ink-soft">ইন্টারনেট ছাড়া গুগল ম্যাপের লিংক আর না-রাখা বইয়ের লেখা খুলবে না। জরুরি নম্বরে ফোন করা যাবে।</p>
        </div>
      </div>
    </section>
  );
}
