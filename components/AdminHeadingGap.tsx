'use client';

import { useEffect, useState } from 'react';

const CHOICES: { v: string; label: string }[] = [
  { v: '1.05', label: 'খুব ঘন' },
  { v: '1.2', label: 'স্বাভাবিক' },
  { v: '1.35', label: 'খোলা' },
  { v: '1.5', label: 'বেশি খোলা' },
];

/**
 * Admin "শিরোনামের লাইন ফাঁক": one setting for the gap between the lines of every big headline
 * on the site (home sections, the hero, page titles). The preview shows a two-line headline at
 * the chosen gap; it is saved and applied to the open page at once.
 */
export default function AdminHeadingGap() {
  const [val, setVal] = useState('1.2');
  const [saved, setSaved] = useState('1.2');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch(`/api/settings?fresh=${Date.now()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((s) => {
        if (typeof s.heading_lh === 'string') {
          setVal(s.heading_lh);
          setSaved(s.heading_lh);
        }
      })
      .catch(() => {});
  }, []);

  const apply = (v: string) => {
    setVal(v);
    document.documentElement.style.setProperty('--head-lh', v); // the whole admin page previews it too
  };

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ heading_lh: val }) });
      if (!res.ok) throw new Error();
      setSaved(val);
      try {
        localStorage.setItem('jk_head_lh', val);
      } catch {
        /* ignore */
      }
      setMsg({ ok: true, text: 'সংরক্ষণ হয়েছে ✓ — সাইটে এক মিনিটের মধ্যে দেখা যাবে' });
    } catch {
      setMsg({ ok: false, text: 'সংরক্ষণ করা যায়নি' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-4" data-testid="admin-heading-gap">
      <h3 className="font-bold text-ink">শিরোনামের লাইন ফাঁক</h3>
      <p className="mt-1 text-xs text-ink-soft">দুই লাইনের শিরোনামে উপরের আর নিচের লাইনের মাঝের ফাঁক — হোমের সব সেকশন, হিরো আর পেজের শিরোনামে একসাথে প্রযোজ্য। য-ফলা, কার-চিহ্ন যেন নিচের লাইনে না লাগে সেটা দেখে ঠিক করুন।</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {CHOICES.map((c) => (
          <button
            key={c.v}
            type="button"
            onClick={() => apply(c.v)}
            aria-pressed={val === c.v}
            className={`rounded-xl border px-4 py-2 text-sm font-bold transition ${val === c.v ? 'border-transparent btn-gradient text-white' : 'border-line bg-overlay text-ink-soft hover:text-ink'}`}
            data-testid={`gap-${c.v}`}
          >
            {c.label}
          </button>
        ))}
        <label className="flex items-center gap-2 text-xs font-semibold text-ink-soft">
          নিজে ঠিক করুন
          <input type="range" min="1" max="1.6" step="0.05" value={val} onChange={(e) => apply(e.target.value)} className="w-32 accent-[var(--color-brand)]" aria-label="লাইন ফাঁক" />
          <span className="w-10 tabular-nums text-ink">{val}</span>
        </label>
      </div>
      <div className="mt-4 rounded-2xl border border-dashed border-line p-4">
        <p className="text-3xl font-bold tracking-tight text-ink sm:text-5xl" style={{ lineHeight: val }}>
          এলাকার সমস্যা
          <br />
          <span className="text-gradient">ও সমাধান</span>
        </p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={busy || val === saved} className="btn-gradient rounded-xl px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50" data-testid="gap-save">
          {busy ? 'সংরক্ষণ হচ্ছে…' : 'ফাঁক সংরক্ষণ করুন'}
        </button>
        {val !== saved && (
          <button type="button" onClick={() => apply(saved)} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-ink-soft hover:bg-overlay">
            বাতিল
          </button>
        )}
        {msg && <span className={`text-sm font-semibold ${msg.ok ? 'text-emerald-500' : 'text-red-500'}`}>{msg.text}</span>}
      </div>
    </section>
  );
}
