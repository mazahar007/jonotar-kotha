'use client';

import { useEffect, useRef, useState } from 'react';
import { NO_HEADING, SECTION_NAMES, sectionLook, type HomeSectionConfig } from '@/lib/home-sections';
import { ListSkeleton } from '@/components/Skeleton';
import AdminHero from './AdminHero';

const inputCls = 'w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-brand';

const BADGE: Record<string, string> = {
  violet: 'bg-violet-500/15 text-violet-300 ring-violet-500/25',
  emerald: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/25',
  amber: 'bg-amber-500/15 text-amber-300 ring-amber-500/25',
  teal: 'bg-teal-500/15 text-teal-300 ring-teal-500/25',
  red: 'bg-red-500/15 text-red-300 ring-red-500/25',
};
const TONE_DOT: Record<string, string> = { brand: 'bg-blue-500', violet: 'bg-violet-500', teal: 'bg-teal-500' };

/**
 * Admin "হোম সেকশন": every home page section in its order. Drag a card (or use ↑ ↓) to move it;
 * the colours shown on each card are the ones it will get at that place on the site. Open a
 * card to change its badge, title, gradient part and subtext, and whether the title takes
 * one line or two. Nothing changes on the site until "সংরক্ষণ করুন".
 */
export default function AdminHomeSections() {
  const [list, setList] = useState<HomeSectionConfig[] | null>(null);
  const [saved, setSaved] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  const dragFrom = useRef<number | null>(null);

  useEffect(() => {
    fetch(`/api/home-sections?fresh=${Date.now()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: HomeSectionConfig[]) => {
        setList(d);
        setSaved(JSON.stringify(d));
      })
      .catch(() => setMsg({ ok: false, text: 'লোড করা যায়নি' }));
  }, []);

  if (!list)
    return (
      <div className="space-y-4">
        <AdminHero />
        <ListSkeleton rows={6} />
      </div>
    );
  const dirty = JSON.stringify(list) !== saved;

  const move = (from: number, to: number) => {
    if (to < 0 || to >= list.length || from === to) return;
    const next = [...list];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    setList(next);
  };
  const patch = (key: string, p: Partial<HomeSectionConfig>) => setList(list.map((s) => (s.key === key ? { ...s, ...p } : s)));

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/home-sections', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(list) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'সংরক্ষণ করা যায়নি');
      setList(d);
      setSaved(JSON.stringify(d));
      setMsg({ ok: true, text: 'সংরক্ষণ হয়েছে ✓ — হোম পেজে আধা মিনিটের মধ্যে দেখা যাবে' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'সংরক্ষণ করা যায়নি' });
    } finally {
      setBusy(false);
    }
  }

  // position among coloured sections (the banner is skipped, hidden ones too) → the colours it gets
  let pos = 0;
  const looks = list.map((s) => (s.visible && s.key !== 'emergency' ? sectionLook(pos++) : null));

  return (
    <div className="space-y-4" data-testid="admin-home-sections">
      <AdminHero />
      <p className="rounded-2xl border border-line bg-overlay p-4 text-sm leading-relaxed text-ink-soft">
        কার্ড ধরে টেনে (বা ↑ ↓ চেপে) উপরে-নিচে সরান — হোম পেজে সেকশনগুলো এই ক্রমেই দেখাবে। প্রতিটা সেকশনের <b className="text-ink">রং তার জায়গা অনুযায়ী নিজে বদলায়</b>, তাই পাশাপাশি দুটো সেকশন কখনো একই রঙের হয় না। কার্ডে চাপ দিলে শিরোনাম বদলানো যায়।
      </p>

      <ol className="space-y-2">
        {list.map((s, i) => {
          const look = looks[i];
          const isOpen = open === s.key;
          const noHead = NO_HEADING.includes(s.key);
          return (
            <li
              key={s.key}
              draggable
              onDragStart={(e) => {
                dragFrom.current = i;
                setDragKey(s.key);
                e.dataTransfer.effectAllowed = 'move';
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (overKey !== s.key) setOverKey(s.key);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragFrom.current != null) move(dragFrom.current, i);
                dragFrom.current = null;
                setDragKey(null);
                setOverKey(null);
              }}
              onDragEnd={() => {
                setDragKey(null);
                setOverKey(null);
              }}
              className={`rounded-2xl border bg-surface transition ${dragKey === s.key ? 'opacity-40' : ''} ${
                overKey === s.key && dragKey !== s.key ? 'border-brand ring-2 ring-brand/30' : 'border-line'
              } ${s.visible ? '' : 'opacity-60'}`}
              data-testid={`home-section-${s.key}`}
            >
              <div className="flex items-center gap-2 p-3">
                <span className="cursor-grab select-none px-1 text-lg text-ink-soft active:cursor-grabbing" title="টেনে সরান" aria-hidden>
                  ⠿
                </span>
                <span className="w-6 shrink-0 text-center text-xs font-bold text-ink-soft">{i + 1}</span>
                <button type="button" onClick={() => setOpen(isOpen ? null : s.key)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-sm font-bold text-ink">{SECTION_NAMES[s.key]}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-soft">
                    {look ? (
                      <>
                        {!noHead && s.badge && <span className={`rounded-full px-2 py-0.5 font-semibold ring-1 ${BADGE[look.badge]}`}>{s.badge}</span>}
                        <span className="inline-flex items-center gap-1">
                          <span className={`h-2.5 w-2.5 rounded-full ${TONE_DOT[look.tone]}`} /> {look.band ? 'রঙিন পটভূমি' : 'সাদা পটভূমি'}
                        </span>
                        {!noHead && <span className="truncate">{s.title} {s.gradient}</span>}
                      </>
                    ) : (
                      <span>{s.visible ? 'পুরো চওড়া ব্যানার — নিজের রং' : 'লুকানো'}</span>
                    )}
                  </span>
                </button>
                <label className="flex shrink-0 items-center gap-1 text-xs font-semibold text-ink-soft" title="হোম পেজে দেখান">
                  <input type="checkbox" checked={s.visible} onChange={(e) => patch(s.key, { visible: e.target.checked })} className="h-4 w-4 accent-[var(--color-brand)]" />
                  দেখান
                </label>
                <div className="flex shrink-0 flex-col">
                  <button type="button" aria-label="উপরে" disabled={i === 0} onClick={() => move(i, i - 1)} className="rounded-md px-2 text-sm text-ink-soft hover:bg-overlay disabled:opacity-30">↑</button>
                  <button type="button" aria-label="নিচে" disabled={i === list.length - 1} onClick={() => move(i, i + 1)} className="rounded-md px-2 text-sm text-ink-soft hover:bg-overlay disabled:opacity-30">↓</button>
                </div>
              </div>

              {isOpen && !noHead && (
                <div className="space-y-3 border-t border-line p-4">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="block">
                      <span className="mb-1 block text-xs font-bold text-ink-soft">ব্যাজ (ছোট লেবেল)</span>
                      <input value={s.badge} onChange={(e) => patch(s.key, { badge: e.target.value })} className={inputCls} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-bold text-ink-soft">শিরোনাম — প্রথম অংশ</span>
                      <input value={s.title} onChange={(e) => patch(s.key, { title: e.target.value })} className={inputCls} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-bold text-ink-soft">শিরোনাম — রঙিন অংশ</span>
                      <input value={s.gradient} onChange={(e) => patch(s.key, { gradient: e.target.value })} className={inputCls} />
                    </label>
                  </div>
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-ink-soft">নিচের ছোট লেখা</span>
                    <textarea value={s.subtext} onChange={(e) => patch(s.key, { subtext: e.target.value })} rows={2} className={inputCls} />
                    {s.key === 'people' && <span className="mt-1 block text-[11px] text-ink-soft"><code>{'{এলাকা}'}</code> লিখলে সেখানে সদস্যের এলাকার নাম বসে।</span>}
                  </label>
                  <label className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <input type="checkbox" checked={s.stacked} onChange={(e) => patch(s.key, { stacked: e.target.checked })} className="h-4 w-4 accent-[var(--color-brand)]" data-testid={`stacked-${s.key}`} />
                    শিরোনাম দুই লাইনে দেখান (রঙিন অংশ নতুন লাইনে)
                  </label>
                  {/* live preview */}
                  <div className="rounded-2xl border border-dashed border-line p-4">
                    <p className="mb-2 text-[11px] font-semibold text-ink-soft">দেখতে যেমন হবে</p>
                    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1 ${BADGE[look?.badge ?? 'violet']}`}>{s.badge}</span>
                    <p className="mt-2 text-2xl font-bold leading-tight text-ink sm:text-3xl">
                      {s.title}
                      {s.stacked ? <br /> : ' '}
                      <span className="text-gradient">{s.gradient}</span>
                    </p>
                    {s.subtext && <p className="mt-2 text-sm text-ink-soft">{s.subtext}</p>}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {/* the floating save bar shows only while the section list has unsaved changes (or just saved) */}
      {(dirty || msg) && (
      <div className="sticky bottom-3 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-lg">
        <button type="button" onClick={save} disabled={busy || !dirty} className="btn-gradient rounded-xl px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50" data-testid="home-sections-save">
          {busy ? 'সংরক্ষণ হচ্ছে…' : 'সংরক্ষণ করুন'}
        </button>
        {dirty && (
          <button type="button" onClick={() => setList(JSON.parse(saved))} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-ink-soft hover:bg-overlay">
            বাতিল
          </button>
        )}
        {msg && <span className={`text-sm font-semibold ${msg.ok ? 'text-emerald-500' : 'text-red-500'}`}>{msg.text}</span>}
        {!msg && dirty && <span className="text-xs text-ink-soft">পরিবর্তন সংরক্ষণ করা হয়নি</span>}
      </div>
      )}
    </div>
  );
}
