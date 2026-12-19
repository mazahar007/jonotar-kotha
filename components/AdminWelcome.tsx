'use client';

import { ListSkeleton } from '@/components/Skeleton';
import { useEffect, useState } from 'react';
import type { WelcomeConfig } from '@/lib/settings';
import { normalizeSocialUrl, SOCIAL_PLATFORMS, type SocialPlatform } from '@/lib/social-links';
import { SOCIAL_META, SocialGlyph } from './SocialIcons';
import { IconCamera } from './icons';
import { WelcomeCard } from './WelcomePopup';
import { BTN_CANCEL, BTN_DELETE, BTN_EDIT } from './adminStyles';

const inputCls = 'w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-brand';
const labelCls = 'mb-1.5 block text-xs font-semibold text-ink-soft';

/** Shrink a picked image in the browser (≤1000px wide JPEG, under ~700KB). */
async function compressImage(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1000 / bmp.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  let q = 0.82;
  let url = canvas.toDataURL('image/jpeg', q);
  while (url.length > 700_000 && q > 0.4) {
    q -= 0.12;
    url = canvas.toDataURL('image/jpeg', q);
  }
  return url;
}

const pickCfg = (c: WelcomeConfig): WelcomeConfig => ({
  enabled: c.enabled,
  seconds: c.seconds,
  title: c.title,
  message: c.message,
  button: c.button,
  image_url: c.image_url,
  repeat_enabled: c.repeat_enabled,
  repeat_seconds: c.repeat_seconds,
  social_title: c.social_title,
  social_links: c.social_links ?? [],
});

/**
 * Admin "স্বাগত বার্তা": turn the visitor thank-you popup on/off, set the
 * seconds before it appears, its title, message, button label and an optional
 * image. It appears once per IP address (a new IP shows it again).
 */
export default function AdminWelcome() {
  const [saved, setSaved] = useState<WelcomeConfig | null>(null);
  const [form, setForm] = useState<WelcomeConfig | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    fetch('/api/welcome', { cache: 'no-store' })
      .then((r) => r.json())
      .then((c) => {
        const cfg = pickCfg(c);
        setSaved(cfg);
        setForm(cfg);
      })
      .catch(() => setMsg({ ok: false, text: 'সেটিংস লোড করা যায়নি' }));
  }, []);

  if (!form || !saved) return <ListSkeleton rows={4} />;

  const set = <K extends keyof WelcomeConfig>(k: K, v: WelcomeConfig[K]) => setForm({ ...form, [k]: v });
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const linkOf = (p: SocialPlatform) => form.social_links.find((l) => l.platform === p)?.url ?? '';
  const setLink = (p: SocialPlatform, url: string) => {
    const others = form.social_links.filter((l) => l.platform !== p);
    // keep the fixed platform order
    const next = url.trim() ? [...others, { platform: p, url }] : others;
    next.sort((a, b) => SOCIAL_PLATFORMS.indexOf(a.platform) - SOCIAL_PLATFORMS.indexOf(b.platform));
    set('social_links', next);
  };
  const badLinks = form.social_links.filter((l) => !normalizeSocialUrl(l.url));

  async function pickImage(f: File | undefined) {
    if (!f || !form) return;
    if (!f.type.startsWith('image/')) {
      setMsg({ ok: false, text: 'শুধু ছবি দেওয়া যাবে' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      // File storage (Supabase) first; otherwise keep a compressed copy in the settings.
      const fd = new FormData();
      fd.append('files', f);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const d = await res.json().catch(() => ({}));
      const url: string | undefined = res.ok && Array.isArray(d.urls) ? d.urls[0] : undefined;
      setForm({ ...form, image_url: url && url.startsWith('https://') ? url : await compressImage(f) });
    } catch {
      try {
        setForm({ ...form, image_url: await compressImage(f) });
      } catch {
        setMsg({ ok: false, text: 'ছবিটি পড়া যায়নি' });
      }
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!form) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/welcome', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'সংরক্ষণ করা যায়নি');
      const cfg = pickCfg(d);
      setSaved(cfg);
      setForm(cfg);
      setMsg({ ok: true, text: 'সংরক্ষণ হয়েছে ✓' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'সংরক্ষণ করা যায়নি' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <p className="rounded-2xl border border-line bg-surface p-4 text-sm leading-relaxed text-ink-soft">
        নতুন কেউ সাইটে এলে নির্ধারিত সেকেন্ড পর এই ধন্যবাদ বার্তাটা দেখাবে। একবার দেখানোর পর একই ব্রাউজারে আবার সাইট খুললে বা রিলোড দিলে নিচে দেওয়া “পরের বারের” সময় পর আবার দেখাবে (চাইলে বন্ধ রাখতে পারেন)। প্রতি পেজ লোডে সর্বোচ্চ একবার।
      </p>

      <div className="space-y-4 rounded-3xl border border-line bg-surface p-5">
        <button
          type="button"
          role="switch"
          aria-checked={form.enabled}
          onClick={() => set('enabled', !form.enabled)}
          className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left text-sm font-bold transition ${
            form.enabled ? 'bg-emerald-500/15 text-emerald-300' : 'bg-overlay text-ink-soft'
          }`}
        >
          <span>{form.enabled ? 'বার্তা চালু আছে' : 'বার্তা বন্ধ আছে'}</span>
          <span className={`relative h-6 w-11 rounded-full transition ${form.enabled ? 'bg-emerald-500' : 'bg-overlay-strong'}`}>
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${form.enabled ? 'left-[22px]' : 'left-0.5'}`} />
          </span>
        </button>

        <label className="block">
          <span className={labelCls}>প্রথমবার: সাইট লোড হওয়ার কত সেকেন্ড পর দেখাবে (৩ – ৬০০)</span>
          <input
            type="number"
            min={3}
            max={600}
            value={form.seconds}
            onChange={(e) => set('seconds', Number(e.target.value))}
            className={`${inputCls} !w-32`}
          />
          <span className="mt-1.5 block text-xs text-ink-soft">ভিজিটর সত্যিই সাইট দেখছে এমন সময়টুকু গোনা হয় (ট্যাব লুকানো থাকলে থামে)।</span>
        </label>

        <div className="space-y-3 rounded-2xl border border-line p-4">
          <label className="flex items-start gap-3 text-sm font-semibold text-ink">
            <input type="checkbox" checked={form.repeat_enabled} onChange={(e) => set('repeat_enabled', e.target.checked)} className="mt-0.5 h-4 w-4" />
            <span>
              একবার দেখানোর পর, একই ব্রাউজারে আবার সাইট খুললে বা রিলোড দিলে আবার দেখাবে
              <span className="block text-xs font-normal text-ink-soft">বন্ধ রাখলে একই ব্রাউজারে আর দেখাবে না (আইপি বদলালে আবার প্রথমবারের মতো দেখাবে)।</span>
            </span>
          </label>
          {form.repeat_enabled && (
            <label className="block">
              <span className={labelCls}>পরের বারগুলোতে কত সেকেন্ড পর দেখাবে (৩ – ৬০০)</span>
              <input
                type="number"
                min={3}
                max={600}
                value={form.repeat_seconds}
                onChange={(e) => set('repeat_seconds', Number(e.target.value))}
                className={`${inputCls} !w-32`}
              />
            </label>
          )}
        </div>

        <label className="block">
          <span className={labelCls}>শিরোনাম</span>
          <input value={form.title} onChange={(e) => set('title', e.target.value)} maxLength={120} className={inputCls} />
        </label>

        <label className="block">
          <span className={labelCls}>বার্তা</span>
          <textarea value={form.message} onChange={(e) => set('message', e.target.value)} maxLength={1000} className={`${inputCls} min-h-28`} />
        </label>

        <label className="block">
          <span className={labelCls}>বাটনের লেখা</span>
          <input value={form.button} onChange={(e) => set('button', e.target.value)} maxLength={40} className={`${inputCls} !w-60`} />
        </label>

        <div>
          <span className={labelCls}>ছবি (ঐচ্ছিক)</span>
          {form.image_url ? (
            <div className="relative overflow-hidden rounded-2xl border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={form.image_url} alt="বার্তার ছবি" className="max-h-56 w-full object-cover" />
              <button type="button" onClick={() => set('image_url', '')} className="absolute right-2 top-2 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white">
                ছবি সরান
              </button>
            </div>
          ) : (
            <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-line-strong bg-overlay text-sm text-ink-soft transition hover:bg-overlay-strong">
              <IconCamera className="h-6 w-6" />
              ছবি বেছে নিন
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => pickImage(e.target.files?.[0])} />
            </label>
          )}
          <span className="mt-1.5 block text-xs text-ink-soft">ছবি না দিলে শুধু রঙিন ব্যানার দেখাবে।</span>
        </div>

        <div className="space-y-3 rounded-2xl border border-line p-4">
          <p className="font-bold text-ink">সোশ্যাল মিডিয়া লিংক</p>
          <p className="-mt-2 text-xs text-ink-soft">যেগুলোর লিংক দেবেন শুধু সেগুলোর আইকন বার্তায় দেখাবে। সব খালি রাখলে অংশটা দেখাবে না।</p>
          <label className="block">
            <span className={labelCls}>শিরোনাম</span>
            <input value={form.social_title} onChange={(e) => set('social_title', e.target.value)} maxLength={80} className={inputCls} />
          </label>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {SOCIAL_PLATFORMS.map((p) => (
              <label key={p} className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white" style={{ backgroundColor: SOCIAL_META[p].bg }} title={SOCIAL_META[p].label}>
                  <SocialGlyph platform={p} className="h-[18px] w-[18px]" />
                </span>
                <input
                  value={linkOf(p)}
                  onChange={(e) => setLink(p, e.target.value)}
                  onBlur={(e) => {
                    const n = normalizeSocialUrl(e.target.value);
                    if (n && n !== e.target.value) setLink(p, n);
                  }}
                  placeholder={`${SOCIAL_META[p].label} লিংক (https://…)`}
                  inputMode="url"
                  className={inputCls}
                />
              </label>
            ))}
          </div>
          {badLinks.length > 0 && <p className="text-xs font-semibold text-red-300">লাল চিহ্নিত লিংকটা সঠিক ওয়েব ঠিকানা নয় (যেমন facebook.com/আপনার-পেজ লিখুন) — এটা সংরক্ষণ হবে না।</p>}
        </div>

        {msg && (
          <p className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${msg.ok ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>{msg.text}</p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={save} disabled={busy || !dirty} className="min-h-12 rounded-2xl btn-gradient font-bold text-white disabled:opacity-50">
            {busy ? 'অপেক্ষা করুন…' : 'সংরক্ষণ করুন'}
          </button>
          <button
            type="button"
            disabled={busy || !dirty}
            onClick={() => {
              setForm(saved);
              setMsg(null);
            }}
            className={`min-h-12 rounded-2xl ${BTN_CANCEL}`}
          >
            বাতিল
          </button>
          <button type="button" onClick={() => setPreview(true)} className="col-span-2 min-h-12 rounded-2xl border border-brand/40 px-5 font-bold text-brand transition hover:bg-brand/10">
            প্রিভিউ দেখুন
          </button>
        </div>
      </div>

      {preview && <WelcomeCard cfg={form} onClose={() => setPreview(false)} />}
    </div>
  );
}
