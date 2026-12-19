'use client';

import { ListSkeleton } from '@/components/Skeleton';
import { useEffect, useState } from 'react';
import type { EmergencyNumber, SiteSettings } from '@/lib/settings';
import { IconX } from '@/components/icons';
import { useConfirm } from '@/components/ConfirmProvider';
import { BTN_CANCEL, BTN_DELETE, BTN_EDIT } from './adminStyles';
import AdminBrand from './AdminBrand';
import { HERO_KEYS } from './AdminHero';

/**
 * Phase 21aj — admin "সেটিংস" tab: the site's editable content.
 * Hero badge / headline lines / subtext / feature pills, site name, and
 * the emergency numbers shown on the home rail + SOS page. Saves via
 * PUT /api/settings (admin session enforced by middleware).
 */

const inputCls =
  'w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-brand';

export default function AdminSettings() {
  const ask = useConfirm();
  const [saved, setSaved] = useState<{ form: SiteSettings; pills: string } | null>(null);
  const [form, setForm] = useState<SiteSettings | null>(null);
  const [pillsText, setPillsText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/settings?fresh=${Date.now()}`, { cache: 'no-store' });
        const data = (await res.json()) as SiteSettings;
        setForm(data);
        setPillsText(data.hero_pills.join(', '));
        setSaved({ form: data, pills: data.hero_pills.join(', ') });
      } catch {
        /* keep empty — admin can still type values */
      }
    })();
  }, []);

  function set<K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) {
    if (!form) return;
    setForm({ ...form, [key]: value });
  }

  function setNumber(i: number, patch: Partial<EmergencyNumber>) {
    if (!form) return;
    const next = form.emergency_numbers.map((n, j) => (j === i ? { ...n, ...patch } : n));
    setForm({ ...form, emergency_numbers: next });
  }

  async function save() {
    if (!form) return;
    setBusy(true);
    setMsg('');
    try {
      // the hero is saved from হোম সেকশন; leaving its fields out here never overwrites a change made there
      const payload = Object.fromEntries(Object.entries(form).filter(([k]) => !(HERO_KEYS as readonly string[]).includes(k)));
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error();
      setSaved({ form, pills: pillsText });
      setMsg('সংরক্ষণ হয়েছে ✓');
    } catch {
      setMsg('সংরক্ষণ করা যায়নি');
    } finally {
      setBusy(false);
    }
  }

  if (!form) return <ListSkeleton rows={4} />;

  return (
    <div className="space-y-6">
      <AdminBrand />

      {/* Site name */}
      <section className="rounded-2xl bg-surface border border-line p-5">
        <h3 className="font-bold text-ink">সাইটের নাম</h3>
        <label className="mt-3 block">
          <span className="mb-1 block text-xs font-bold text-ink-soft">নাম</span>
          <input value={form.site_name} onChange={(e) => set('site_name', e.target.value)} className={inputCls} />
        </label>
        <label className="mt-3 block">
          <span className="mb-1 block text-xs font-bold text-ink-soft">ফুটারের বাম পাশের লেখা (লোগোর নিচে)</span>
          <textarea
            value={form.footer_blurb}
            onChange={(e) => set('footer_blurb', e.target.value)}
            rows={3}
            maxLength={600}
            className={`${inputCls} py-2`}
            data-testid="settings-footer-blurb"
          />
          <span className="mt-1 block text-[11px] text-ink-soft">নতুন লাইন দিলে ফুটারেও নতুন লাইনে দেখাবে। ফাঁকা রাখলে ডিফল্ট লেখা দেখাবে।</span>
        </label>
        <label className="mt-3 block">
          <span className="mb-1 block text-xs font-bold text-ink-soft">ফুটারের লেখা (সবার নিচে)</span>
          <input
            value={form.footer_text}
            onChange={(e) => set('footer_text', e.target.value)}
            placeholder="Jonotar Kotha | জনতার কথা {year}"
            className={inputCls}
            data-testid="settings-footer-text"
          />
          <span className="mt-1 block text-[11px] text-ink-soft">
            <code>{'{year}'}</code> লিখলে সেখানে চলতি সালটা বসে যাবে (এখন: {new Date().getFullYear()})। ফাঁকা রাখলে ডিফল্ট লেখা দেখাবে।
          </span>
        </label>
        <label className="mt-4 flex items-start gap-3 rounded-xl border border-line bg-overlay p-3">
          <input
            type="checkbox"
            checked={form.show_clock !== '0'}
            onChange={(e) => set('show_clock', e.target.checked ? '1' : '0')}
            className="mt-0.5 h-4 w-4 accent-[var(--color-brand)]"
            data-testid="settings-show-clock"
          />
          <span>
            <b className="block text-sm text-ink">🕒 হেডারের ওপরে তারিখ ও ঘড়ি দেখান</b>
            <span className="text-[11px] text-ink-soft">বাংলাদেশের সময়ে, সব পাবলিক পেজে। বন্ধ করলে বারটা পুরো সরে যায়; সেভ করার পর সাইটে কয়েক সেকেন্ডের মধ্যে কাজ করে।</span>
          </span>
        </label>
        <div className="mt-4 rounded-xl border border-line bg-overlay p-3" data-testid="settings-theme">
          <b className="block text-sm text-ink">🌗 ডার্ক / লাইট মোড</b>
          <span className="mt-2 block text-xs font-bold text-ink-soft">নতুন ভিজিটর প্রথমে কোনটা দেখবেন (ডিফল্ট)</span>
          <span className="mt-1 flex flex-wrap gap-2">
            {[
              ['dark', '🌙 ডার্ক'],
              ['light', '☀️ লাইট'],
              ['system', '📱 ডিভাইস যেটা ব্যবহার করে'],
            ].map(([v, l]) => (
              <button
                key={v}
                type="button"
                onClick={() => set('theme_default', v)}
                aria-pressed={form.theme_default === v}
                className={`rounded-xl px-4 py-2 text-sm font-bold transition ${form.theme_default === v ? 'bg-brand text-white' : 'border border-line bg-surface text-ink-soft'}`}
                data-testid={`theme-default-${v}`}
              >
                {l}
              </button>
            ))}
          </span>
          <label className="mt-3 flex items-start gap-3">
            <input type="checkbox" checked={form.theme_switch !== '0'} onChange={(e) => set('theme_switch', e.target.checked ? '1' : '0')} className="mt-0.5 h-4 w-4 accent-[var(--color-brand)]" data-testid="theme-switch" />
            <span>
              <b className="block text-sm text-ink">ভিজিটর নিজে ডার্ক/লাইট বদলাতে পারবেন (হেডারে ☀️/🌙 বোতাম)</b>
              <span className="text-[11px] text-ink-soft">বন্ধ করলে বোতামটা সরে যায়, সবাই ওপরের ডিফল্ট মোডই দেখবেন। চালু থাকলে যিনি একবার নিজে বদলেছেন তাঁর বাছাইটাই মনে থাকে — যাঁরা কখনো বদলাননি তাঁরা ডিফল্ট দেখেন। এডমিন প্যানেল সবসময় লাইট।</span>
            </span>
          </label>
        </div>
        <label className="mt-4 block rounded-xl border border-line bg-overlay p-3">
          <b className="block text-sm text-ink">💫 হিরোর রিংয়ের আলো — এক পাক ঘুরতে কত সেকেন্ড</b>
          <span className="mt-2 flex items-center gap-3">
            <input
              type="range"
              min={5}
              max={120}
              step={1}
              value={Number(form.orbit_seconds) || 30}
              onChange={(e) => set('orbit_seconds', e.target.value)}
              className="flex-1 accent-[var(--color-brand)]"
              data-testid="settings-orbit-range"
            />
            <input
              type="number"
              min={5}
              max={120}
              value={form.orbit_seconds}
              onChange={(e) => set('orbit_seconds', e.target.value)}
              className="w-20 rounded-lg border border-line bg-surface px-2 py-1.5 text-sm"
              data-testid="settings-orbit-seconds"
            />
            <span className="text-sm text-ink-soft">সেকেন্ড</span>
          </span>
          <span className="mt-1 block text-[11px] text-ink-soft">৫ থেকে ১২০। প্রতি পাকে রং বদলায়, ৭ পাকে ৭টা রং — তারপর আবার লাল।</span>
        </label>
      </section>

      {/* the hero moved to হোম সেকশন, next to the other home page sections */}
      <p className="rounded-2xl border border-line bg-overlay p-4 text-sm text-ink-soft">
        হোম পেজের হিরো (বড় শিরোনাম, বোতাম, পিল) এখন <b className="text-ink">এলাকা ও সেটিংস → হোম সেকশন</b>-এ সবার উপরে বদলানো যায়।
      </p>

      {/* Emergency numbers */}
      <section className="rounded-2xl bg-surface border border-line p-5">
        <h3 className="font-bold text-ink">জরুরি নম্বর</h3>
        <p className="mt-1 text-xs text-ink-soft">
          হোমপেজের জরুরি নম্বর কার্ড + SOS পেজের কল বাটনে দেখাবে। প্রথম নম্বরটি SOS-এর প্রধান নম্বর।
        </p>
        <div className="mt-3 space-y-2">
          {form.emergency_numbers.map((n, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                value={n.name}
                onChange={(e) => setNumber(i, { name: e.target.value })}
                placeholder="নাম (যেমন: জাতীয় জরুরি সেবা)"
                className={inputCls}
              />
              <input
                value={n.number}
                onChange={(e) => setNumber(i, { number: e.target.value.replace(/[^0-9]/g, '') })}
                placeholder="নম্বর"
                inputMode="tel"
                className={`${inputCls} !w-28 shrink-0`}
              />
              <button
                type="button"
                onClick={async () => {
                  if (await ask({ message: `জরুরি নম্বর "${form.emergency_numbers[i]?.name || form.emergency_numbers[i]?.number || ''}" মুছে যাবে।` })) {
                    set('emergency_numbers', form.emergency_numbers.filter((_, j) => j !== i));
                  }
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/15 text-red-300"
                aria-label="মুছুন"
              >
                <IconX className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => set('emergency_numbers', [...form.emergency_numbers, { name: '', number: '' }])}
          className="mt-3 w-full rounded-2xl border-2 border-dashed border-line-strong py-2.5 text-sm font-bold text-ink-soft"
        >
          + নম্বর যোগ করুন
        </button>
      </section>

      {msg && <p className="rounded-xl bg-surface border border-line px-4 py-3 text-center text-sm font-bold text-ink">{msg}</p>}

      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={save}
          disabled={busy}
          className="min-h-12 rounded-2xl btn-gradient font-bold text-white disabled:opacity-50"
        >
          {busy ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
        </button>
        <button
          type="button"
          disabled={busy || !saved}
          onClick={() => {
            if (!saved) return;
            setForm(saved.form);
            setPillsText(saved.pills);
            setMsg('');
          }}
          className={`min-h-12 rounded-2xl ${BTN_CANCEL}`}
        >
          বাতিল
        </button>
      </div>
    </div>
  );
}
