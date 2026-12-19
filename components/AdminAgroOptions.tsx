'use client';

import { useEffect, useState } from 'react';
import { MAX_HUB_OPTIONS, type HubOption } from '@/lib/agro-hub-extra';

const inputCls = 'min-h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand';
const blank: HubOption = { emoji: '🌿', title: '', text: '', href: '' };

/** Admin → এগ্রো বিজনেস হাব → নতুন অপশন: add your own tiles to the হাব (shown on /agro and in this admin hub). */
export default function AdminAgroOptions({ onSaved }: { onSaved?: (list: HubOption[]) => void }) {
  const [list, setList] = useState<HubOption[] | null>(null);
  const [draft, setDraft] = useState<HubOption>(blank);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch(`/api/agro/hub-options?fresh=${Date.now()}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setList(Array.isArray(d) ? d : []))
      .catch(() => setList([]));
  }, []);

  async function save(next: HubOption[], okText: string) {
    setMsg(null);
    const res = await fetch('/api/agro/hub-options', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next) }).catch(() => null);
    const d = await res?.json().catch(() => null);
    if (!res?.ok) return setMsg({ ok: false, text: d?.error || 'সংরক্ষণ হয়নি' });
    setList(d);
    onSaved?.(d);
    setMsg({ ok: true, text: okText });
    return true;
  }

  async function add() {
    if (!draft.title.trim()) return setMsg({ ok: false, text: 'অপশনের নাম লিখুন' });
    if (!/^(\/|https:\/\/)/.test(draft.href.trim())) return setMsg({ ok: false, text: 'লিংক “/পেজ” বা “https://…” দিয়ে শুরু হতে হবে' });
    if (await save([...(list ?? []), { ...draft, title: draft.title.trim(), href: draft.href.trim() }], '✅ অপশন যোগ হয়েছে — এগ্রো হাবে দেখাবে')) setDraft(blank);
  }

  return (
    <div className="space-y-4" data-testid="admin-agro-options">
      <div className="rounded-2xl border border-line bg-surface p-4">
        <h3 className="font-extrabold text-ink">＋ নতুন অপশন যোগ করুন</h3>
        <p className="text-xs text-ink-soft">এগ্রো বিজনেস হাবের পেজে (আর এই এডমিন হাবে) একটা নতুন টাইল আসবে। লিংক হবে সাইটের ভেতরের পেজ (/agro/…) বা https:// লিংক। সর্বোচ্চ {MAX_HUB_OPTIONS}টি।</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-[5rem_minmax(0,1fr)]">
          <input value={draft.emoji} onChange={(e) => setDraft({ ...draft, emoji: e.target.value })} maxLength={4} aria-label="আইকন (ইমোজি)" placeholder="🌿" className={`${inputCls} text-center text-lg`} />
          <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} maxLength={40} placeholder="অপশনের নাম (যেমন: কৃষি ঋণ তথ্য)" className={inputCls} data-testid="opt-title" />
        </div>
        <input value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} maxLength={100} placeholder="ছোট বিবরণ (ঐচ্ছিক)" className={`${inputCls} mt-2`} />
        <input value={draft.href} onChange={(e) => setDraft({ ...draft, href: e.target.value })} placeholder="লিংক: /agro/services অথবা https://…" className={`${inputCls} mt-2`} data-testid="opt-href" />
        <button onClick={add} disabled={(list?.length ?? 0) >= MAX_HUB_OPTIONS} className="mt-3 min-h-11 rounded-xl bg-emerald-600 px-6 text-sm font-bold text-white disabled:opacity-40" data-testid="opt-add">
          যোগ করুন
        </button>
        {msg && <p className={`mt-2 text-sm font-semibold ${msg.ok ? 'text-emerald-600' : 'text-red-500'}`}>{msg.text}</p>}
      </div>
      <ul className="space-y-2">
        {list === null && <li className="h-16 animate-pulse rounded-2xl bg-overlay" />}
        {list?.map((o, i) => (
          <li key={`${o.href}-${i}`} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3" data-testid="opt-row">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-2xl" aria-hidden>
              {o.emoji}
            </span>
            <span className="min-w-0 flex-1">
              <b className="block truncate text-ink">{o.title}</b>
              <span className="block truncate text-xs text-ink-soft">
                {o.href}
                {o.text ? ` · ${o.text}` : ''}
              </span>
            </span>
            <button disabled={i === 0} onClick={() => { const n = [...list]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; save(n, 'ক্রম বদলেছে'); }} className="rounded-lg px-2 py-1 text-ink-soft disabled:opacity-30" aria-label="ওপরে">↑</button>
            <button disabled={i === list.length - 1} onClick={() => { const n = [...list]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; save(n, 'ক্রম বদলেছে'); }} className="rounded-lg px-2 py-1 text-ink-soft disabled:opacity-30" aria-label="নিচে">↓</button>
            <button onClick={() => confirm(`“${o.title}” মুছবেন?`) && save(list.filter((_, k) => k !== i), 'মোছা হয়েছে')} className="text-xs font-bold text-red-500">
              মুছুন
            </button>
          </li>
        ))}
        {list && !list.length && <li className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-ink-soft">এখনো নিজের কোনো অপশন যোগ করেননি।</li>}
      </ul>
    </div>
  );
}
