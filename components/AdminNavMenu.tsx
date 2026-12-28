'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_NAV, MAX_NAV, cleanNavHref, type NavItem } from '@/lib/nav-menu';

const inputCls = 'min-h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand';

/** Pages of the site, for quick adding. */
const PAGES: [string, string][] = [
  ['হোম', '/'], ['রিপোর্ট', '/reports'], ['রিপোর্ট করুন', '/report'], ['রোড', '/roads'], ['রক্তদাতা', '/blood'], ['স্বাস্থ্য', '/health'], ['আবহাওয়া', '/weather'],
  ['বাজারদর', '/bazar'], ['জরিপ', '/surveys'], ['SOS', '/sos'], ['চাকরির বাজার', '/jobs'], ['এগ্রো বিজনেস হাব', '/agro'], ['কৃষি পরামর্শ', '/agro/qa'],
  ['যন্ত্র ভাড়া', '/agro/machines'], ['যৌথ বিক্রি', '/agro/coop'], ['সরকারি কৃষি সেবা', '/agro/services'], ['ভ্রমণ গাইড', '/travel'], ['ট্যুর সেবা', '/travel/tours'], ['সোশ্যাল লাইভ', '/social'],
  ['ম্যাপ', '/map'], ['জরুরি ঘোষণা', '/broadcasts'], ['পরিবার', '/family'], ['আমার এলাকার মানুষ', '/amar-elaka'], ['প্রমাণ লকার', '/locker'], ['আমার ড্যাশবোর্ড', '/dashboard'],
];

const newId = () => Math.random().toString(36).slice(2, 10);

/** Admin → মেনু: the header links — add, rename, change the link, delete, reorder, and where each one shows. */
export default function AdminNavMenu() {
  const [list, setList] = useState<NavItem[] | null>(null);
  const [saved, setSaved] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const [pick, setPick] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/nav-menu?fresh=${Date.now()}`)
      .then((r) => r.json())
      .then((d: NavItem[]) => {
        setList(d);
        setSaved(JSON.stringify(d));
      })
      .catch(() => setList(DEFAULT_NAV));
  }, []);

  if (!list) return <div className="h-60 animate-pulse rounded-2xl bg-overlay" />;
  const dirty = JSON.stringify(list) !== saved;
  const bad = list.some((x) => !x.label.trim() || !cleanNavHref(x.href));
  const patch = (i: number, p: Partial<NavItem>) => setList(list.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const move = (from: number, to: number) => {
    if (to < 0 || to >= list.length) return;
    const l = [...list];
    const [x] = l.splice(from, 1);
    l.splice(to, 0, x);
    setList(l);
  };
  const add = (label: string, href: string) => {
    if (list.length >= MAX_NAV) return setMsg({ ok: false, text: `সর্বোচ্চ ${MAX_NAV}টা লিংক` });
    const id = newId();
    setList([...list, { id, label, href, place: 'more', tablet: false, phone: true, visible: true }]);
    setOpenId(id);
  };

  async function save() {
    setBusy(true);
    setMsg(null);
    const res = await fetch('/api/nav-menu', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(list) }).catch(() => null);
    setBusy(false);
    const d = await res?.json().catch(() => null);
    if (!res?.ok) return setMsg({ ok: false, text: d?.error || 'সংরক্ষণ হয়নি' });
    setList(d);
    setSaved(JSON.stringify(d));
    try {
      localStorage.setItem('jk_nav', JSON.stringify(d));
    } catch {
      /* private mode */
    }
    setMsg({ ok: true, text: '✅ মেনু সংরক্ষণ হয়েছে — সাইটে এক মিনিটের মধ্যে দেখাবে' });
  }

  const main = list.filter((x) => x.visible && x.place === 'main');
  const more = list.filter((x) => x.visible && x.place === 'more');

  return (
    <div className="space-y-4" data-testid="admin-nav-menu">
      <div className="rounded-2xl border border-line bg-surface p-4">
        <h2 className="text-lg font-extrabold text-ink">☰ হেডারের মেনু</h2>
        <p className="mt-1 text-sm text-ink-soft">
          টেনে (বা ↑ ↓ চেপে) ক্রম সাজান। প্রতিটা লিংক কোথায় দেখাবে বেছে দিন: <b className="text-ink">ওপরের সারি</b> (বড় স্ক্রিনে সরাসরি) বা <b className="text-ink">☰ মেনুর ভেতরে</b>। <b className="text-ink">ট্যাবলেট</b> টিক দিলে ট্যাবলেটের হেডারেও দেখায় (প্রথম ৪টা)। <b className="text-ink">মোবাইল</b> টিক তুলে দিলে ফোনের ☰ মেনুতে দেখায় না — যেমন নিচের বারে যেগুলো আগে থেকেই আছে।
        </p>
      </div>

      {/* preview */}
      <div className="overflow-x-auto rounded-2xl border border-dashed border-line bg-surface p-3">
        <p className="mb-2 text-[11px] font-semibold text-ink-soft">বড় স্ক্রিনে যেমন দেখাবে</p>
        <div className="flex min-w-max items-center gap-1 rounded-xl bg-overlay px-3 py-2 text-[13px] font-semibold text-ink-soft">
          {main.map((x) => (
            <span key={x.id} className="rounded-lg px-2.5 py-1 hover:bg-surface">
              {x.label}
            </span>
          ))}
          {more.length > 0 && (
            <span className="group relative rounded-lg px-2.5 py-1 text-ink">
              ☰ মেনু ▾<span className="ml-1 text-[11px] font-normal text-ink-soft">({more.map((x) => x.label).join(', ')})</span>
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        <button type="button" onClick={() => setOpenId(null)} className="rounded-lg border border-line px-3 py-1.5 font-bold text-ink-soft hover:bg-overlay">
          সব বন্ধ করুন
        </button>
        <span className="py-1.5 text-ink-soft">লিংকের সারিতে চাপলে শুধু সেটাই খোলে — সেখানে নাম, লিংক আর কোথায় দেখাবে বদলাতে পারবেন।</span>
      </div>

      <ol className="space-y-2">
        {list.map((x, i) => {
          const hrefBad = !cleanNavHref(x.href) || !x.label.trim();
          const open = openId === x.id;
          return (
            <li
              key={x.id}
              draggable={!open}
              onDragStart={() => setDrag(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (drag !== null) move(drag, i);
                setDrag(null);
              }}
              className={`overflow-hidden rounded-2xl border bg-surface transition ${drag === i ? 'opacity-40' : ''} ${open ? 'border-brand/60 bg-brand/[0.06] shadow-lg ring-2 ring-brand/20' : hrefBad ? 'border-red-500' : 'border-line'} ${x.visible ? '' : 'opacity-60'}`}
              data-testid="nav-row"
            >
              <div className="flex items-center gap-2 p-2.5">
                <span className="cursor-grab select-none px-1 text-lg text-ink-soft" title="টেনে সরান" aria-hidden>
                  ⠿
                </span>
                <span className="w-5 text-center text-xs font-bold text-ink-soft">{i + 1}</span>
                <button type="button" onClick={() => setOpenId(open ? null : x.id)} aria-expanded={open} className="min-w-0 flex-1 text-left" data-testid="nav-toggle">
                  <span className="block truncate text-sm font-bold text-ink">{x.label || 'নাম নেই'}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-soft">
                    <span className="max-w-[16rem] truncate">{x.href}</span>
                    <span className="rounded-full bg-overlay px-2 py-0.5 font-semibold">{x.place === 'main' ? 'ওপরের সারি' : '☰ মেনুতে'}</span>
                    {x.tablet && <span className="rounded-full bg-overlay px-2 py-0.5 font-semibold">ট্যাবলেট</span>}
                    {!x.phone && <span className="rounded-full bg-overlay px-2 py-0.5 font-semibold">ফোনে নেই</span>}
                    {!x.visible && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-bold text-amber-600">লুকানো</span>}
                    {hrefBad && <span className="font-bold text-red-500">ঠিক করুন</span>}
                  </span>
                </button>
                <div className="flex shrink-0 flex-col">
                  <button type="button" aria-label="উপরে" disabled={i === 0} onClick={() => move(i, i - 1)} className="rounded px-2 text-sm text-ink-soft hover:bg-overlay disabled:opacity-30">
                    ↑
                  </button>
                  <button type="button" aria-label="নিচে" disabled={i === list.length - 1} onClick={() => move(i, i + 1)} className="rounded px-2 text-sm text-ink-soft hover:bg-overlay disabled:opacity-30">
                    ↓
                  </button>
                </div>
                <button type="button" onClick={() => setOpenId(open ? null : x.id)} className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${open ? 'bg-brand text-white' : 'text-ink-soft hover:bg-overlay'}`}>
                  {open ? '▲ বন্ধ' : '✎ এডিট'}
                </button>
              </div>

              {open && (
                <div className="space-y-3 border-t border-brand/30 p-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block text-xs font-bold text-ink-soft">নাম</span>
                      <input value={x.label} onChange={(e) => patch(i, { label: e.target.value })} placeholder="নাম" maxLength={40} className={inputCls} data-testid="nav-label" />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-bold text-ink-soft">লিংক</span>
                      <input value={x.href} onChange={(e) => patch(i, { href: e.target.value })} placeholder="/page বা https://…" className={`${inputCls} ${!cleanNavHref(x.href) ? 'border-red-500' : ''}`} data-testid="nav-href" />
                      {!cleanNavHref(x.href) && <span className="mt-1 block text-[11px] font-semibold text-red-500">লিংক / দিয়ে (যেমন /bazar) বা https:// দিয়ে শুরু হবে</span>}
                    </label>
                    <label className="block sm:col-span-2">
                      <span className="mb-1 block text-xs font-bold text-ink-soft">কোথায় দেখাবে</span>
                      <select value={x.place} onChange={(e) => patch(i, { place: e.target.value as NavItem['place'] })} className={inputCls}>
                        <option value="main">ওপরের সারি</option>
                        <option value="more">☰ মেনুর ভেতরে</option>
                      </select>
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold text-ink">
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={x.visible} onChange={(e) => patch(i, { visible: e.target.checked })} className="h-4 w-4" /> দেখান
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={x.tablet} onChange={(e) => patch(i, { tablet: e.target.checked })} className="h-4 w-4" /> ট্যাবলেট
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={x.phone} onChange={(e) => patch(i, { phone: e.target.checked })} className="h-4 w-4" /> মোবাইল মেনু
                    </label>
                    <button type="button" onClick={() => confirm(`"${x.label}" মুছবেন?`) && setList(list.filter((_, j) => j !== i))} className="ml-auto rounded-lg px-3 py-1.5 font-bold text-red-500 hover:bg-red-500/10" data-testid="nav-delete">
                      মুছুন
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap gap-2 rounded-2xl border border-line bg-surface p-3">
        <select value={pick} onChange={(e) => setPick(e.target.value)} className={`${inputCls} w-auto min-w-0 flex-1`} aria-label="সাইটের পেজ" data-testid="nav-pick">
          <option value="">সাইটের একটা পেজ বাছুন…</option>
          {PAGES.filter(([, h]) => !list.some((x) => x.href === h)).map(([l, h]) => (
            <option key={h} value={h}>
              {l} ({h})
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!pick}
          onClick={() => {
            const p = PAGES.find(([, h]) => h === pick);
            if (p) add(p[0], p[1]);
            setPick('');
          }}
          className="rounded-xl bg-brand px-4 text-sm font-bold text-white disabled:opacity-40"
          data-testid="nav-add-page"
        >
          ＋ যোগ করুন
        </button>
        <button type="button" onClick={() => add('নতুন লিংক', '/')} className="rounded-xl border border-line px-4 text-sm font-bold text-ink" data-testid="nav-add-custom">
          ＋ নিজের লিংক
        </button>
        <button
          type="button"
          onClick={() => confirm('মেনু আগের মতো (ডিফল্ট) করে দেবেন? সংরক্ষণ চাপলে তবেই কাজ করবে।') && setList(DEFAULT_NAV.map((x) => ({ ...x })))}
          className="ml-auto rounded-xl px-3 text-sm font-bold text-ink-soft hover:bg-overlay"
        >
          ↺ ডিফল্ট
        </button>
      </div>

      {(dirty || msg) && (
        <div className="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-2xl items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-2xl lg:left-72">
          <span className={`min-w-0 flex-1 text-sm font-semibold ${msg ? (msg.ok ? 'text-emerald-600' : 'text-red-500') : 'text-ink'}`}>{msg ? msg.text : bad ? 'কিছু লিংক ঠিক নেই — লাল ঘর ঠিক করুন' : 'পরিবর্তন সংরক্ষণ হয়নি'}</span>
          {dirty && (
            <button type="button" onClick={save} disabled={busy || bad} className="btn-gradient rounded-xl px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50" data-testid="nav-save">
              {busy ? 'সংরক্ষণ হচ্ছে…' : 'সংরক্ষণ করুন'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
