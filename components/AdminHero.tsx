'use client';

import { useEffect, useState } from 'react';
import type { SiteSettings } from '@/lib/settings';
import { ListSkeleton } from '@/components/Skeleton';

const inputCls = 'w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-brand';

/** The hero fields this editor owns (Settings → সেটিংস no longer sends them). */
export const HERO_KEYS = [
  'hero_live',
  'hero_badge',
  'hero_line1',
  'hero_line2',
  'hero_line3',
  'hero_subtext',
  'hero_pills',
  'hero_cta1_text',
  'hero_cta1_link',
  'hero_cta2_text',
  'hero_cta2_link',
  'hero_place',
  'hero_place_note',
] as const;
type HeroKey = (typeof HERO_KEYS)[number];
type Hero = Pick<SiteSettings, HeroKey>;

const okLink = (v: string) => /^\/[^\s]*$/.test(v.trim()) || /^https:\/\/\S+$/i.test(v.trim());

/**
 * Admin "হিরো সেকশন" (top of হোম সেকশন): everything in the first screen of the home page —
 * the badge, the three headline lines, the subtext, the feature pills, both buttons (text and
 * link) and the 📍 line — with a live preview. Saved on its own.
 */
export default function AdminHero() {
  const [form, setForm] = useState<Hero | null>(null);
  const [pills, setPills] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    fetch(`/api/settings?fresh=${Date.now()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: SiteSettings) => {
        const h = Object.fromEntries(HERO_KEYS.map((k) => [k, d[k]])) as Hero;
        setForm(h);
        setPills(h.hero_pills.join(', '));
        setSaved(JSON.stringify({ ...h, hero_pills: h.hero_pills.join(', ') }));
      })
      .catch(() => setMsg({ ok: false, text: 'লোড করা যায়নি' }));
  }, []);

  if (!form) return <ListSkeleton rows={2} />;
  const set = <K extends HeroKey>(k: K, v: Hero[K]) => setForm({ ...form, [k]: v });
  const dirty = JSON.stringify({ ...form, hero_pills: pills }) !== saved;
  const badLinks = !okLink(form.hero_cta1_link) || !okLink(form.hero_cta2_link);
  const pillList = pills.split(',').map((p) => p.trim()).filter(Boolean);

  async function save() {
    if (!form || badLinks) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, hero_pills: pillList }),
      });
      if (!res.ok) throw new Error();
      setSaved(JSON.stringify({ ...form, hero_pills: pills }));
      setMsg({ ok: true, text: 'সংরক্ষণ হয়েছে ✓ — হোম পেজে এক মিনিটের মধ্যে দেখা যাবে' });
    } catch {
      setMsg({ ok: false, text: 'সংরক্ষণ করা যায়নি' });
    } finally {
      setBusy(false);
    }
  }

  const field = (k: HeroKey, label: string, hint?: string, ph?: string) => (
    <label className="block">
      <span className="mb-1 block text-xs font-bold text-ink-soft">{label}</span>
      <input value={String(form[k] ?? '')} onChange={(e) => set(k, e.target.value as never)} placeholder={ph} className={inputCls} data-testid={`hero-${k}`} />
      {hint && <span className="mt-1 block text-[11px] text-ink-soft">{hint}</span>}
    </label>
  );

  return (
    <section className="rounded-2xl border-2 border-brand/30 bg-surface" data-testid="admin-hero">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 p-4 text-left">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/15 text-lg" aria-hidden>
          🏠
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-ink">হিরো সেকশন (সবার উপরের প্রথম স্ক্রিন)</span>
          <span className="block truncate text-xs text-ink-soft">
            {form.hero_line1} {form.hero_line2} {form.hero_line3}
          </span>
        </span>
        <span className="text-sm text-ink-soft" aria-hidden>
          {open ? '▴' : '▾'}
        </span>
      </button>

      {open && (
        <div className="grid gap-5 border-t border-line p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
              {field('hero_live', 'সবুজ লেখা', 'ফাঁকা রাখলে লুকাবে')}
              {field('hero_badge', 'ব্যাজের লেখা')}
            </div>
            {field('hero_line1', 'হেডলাইন — লাইন ১ (সাধারণ রং)')}
            {field('hero_line2', 'হেডলাইন — লাইন ২ (রঙিন)', 'ফাঁকা রাখলে এই লাইন থাকবে না')}
            {field('hero_line3', 'হেডলাইন — লাইন ৩ (রঙিন)', 'ফাঁকা রাখলে এই লাইন থাকবে না')}
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-ink-soft">নিচের লেখা</span>
              <textarea value={form.hero_subtext} onChange={(e) => set('hero_subtext', e.target.value)} rows={3} className={inputCls} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-ink-soft">ফিচার পিল (কমা দিয়ে আলাদা করুন)</span>
              <input value={pills} onChange={(e) => setPills(e.target.value)} className={inputCls} />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              {field('hero_cta1_text', 'নীল বোতামের লেখা')}
              {field('hero_cta1_link', 'নীল বোতামের লিংক', 'সাইটের পেজ (যেমন /report) বা https:// লিংক', '/report')}
              {field('hero_cta2_text', 'লাল বোতামের লেখা')}
              {field('hero_cta2_link', 'লাল বোতামের লিংক', 'সাইটের পেজ (যেমন /sos) বা https:// লিংক', '/sos')}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {field('hero_place', '📍 লাইনের মোটা লেখা', 'যেমন: ময়মনসিংহ সদর')}
              {field('hero_place_note', '📍 লাইনের বাকি লেখা', 'দুটোই ফাঁকা রাখলে লাইনটা লুকাবে')}
            </div>
            {badLinks && <p className="text-sm font-semibold text-red-500">বোতামের লিংক / দিয়ে শুরু হবে (যেমন /report) অথবা https:// দিয়ে।</p>}
          </div>

          {/* live preview */}
          <div className="rounded-2xl border border-dashed border-line p-5" data-testid="hero-preview">
            <p className="mb-3 text-[11px] font-semibold text-ink-soft">দেখতে যেমন হবে</p>
            <span className="inline-flex items-center gap-2 rounded-full bg-overlay px-3 py-1.5 text-xs ring-1 ring-line">
              {form.hero_live && <span className="font-semibold text-emerald-500">● {form.hero_live}</span>}
              {form.hero_live && <span className="h-3 w-px bg-line" aria-hidden />}
              <span className="text-ink-soft">{form.hero_badge}</span>
            </span>
            <p className="mt-4 text-3xl font-bold leading-tight sm:text-4xl">
              <span className="block text-ink">{form.hero_line1}</span>
              {form.hero_line2 && <span className="text-gradient block">{form.hero_line2}</span>}
              {form.hero_line3 && <span className="text-gradient block">{form.hero_line3}</span>}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">{form.hero_subtext}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {pillList.map((p) => (
                <span key={p} className="rounded-full bg-overlay px-2.5 py-1 text-[11px] font-medium text-ink ring-1 ring-line">
                  ✓ {p}
                </span>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded-xl bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white">{form.hero_cta1_text}</span>
              <span className="rounded-xl bg-red-500 px-4 py-2.5 text-sm font-semibold text-white">{form.hero_cta2_text} →</span>
            </div>
            {(form.hero_place || form.hero_place_note) && (
              <p className="mt-4 text-xs text-ink-soft">
                📍 {form.hero_place && <b className="text-ink">{form.hero_place}</b>}
                {form.hero_place && form.hero_place_note && ' · '}
                {form.hero_place_note}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 lg:col-span-2">
            <button type="button" onClick={save} disabled={busy || !dirty || badLinks} className="btn-gradient rounded-xl px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50" data-testid="hero-save">
              {busy ? 'সংরক্ষণ হচ্ছে…' : 'হিরো সংরক্ষণ করুন'}
            </button>
            {dirty && (
              <button
                type="button"
                onClick={() => {
                  const s = JSON.parse(saved);
                  setPills(s.hero_pills);
                  setForm({ ...s, hero_pills: String(s.hero_pills).split(',').map((p: string) => p.trim()).filter(Boolean) });
                }}
                className="rounded-xl px-4 py-2.5 text-sm font-semibold text-ink-soft hover:bg-overlay"
              >
                বাতিল
              </button>
            )}
            {msg && <span className={`text-sm font-semibold ${msg.ok ? 'text-emerald-500' : 'text-red-500'}`}>{msg.text}</span>}
          </div>
        </div>
      )}
    </section>
  );
}
