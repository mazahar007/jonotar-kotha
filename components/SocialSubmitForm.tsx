'use client';

import { useState } from 'react';
import { SOCIAL_CATEGORIES, SOCIAL_PLATFORMS, type SocialPost } from '@/lib/social';
import DistrictPicker, { type DistrictValue } from './DistrictPicker';
import { IconCamera, IconSend } from './icons';
import { BTN_CANCEL } from './adminStyles';
import Select from './Select';

const inputCls =
  'w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-soft/60 focus:border-brand';

const AGO = [
  { label: 'এইমাত্র', h: 0 },
  { label: '১ ঘণ্টা আগে', h: 1 },
  { label: '২ ঘণ্টা আগে', h: 2 },
  { label: '৪ ঘণ্টা আগে', h: 4 },
  { label: '৮ ঘণ্টা আগে', h: 8 },
  { label: '১২ ঘণ্টা আগে', h: 12 },
];

/** Shrink a screenshot in the browser (≤1080px wide JPEG) and return a data URL. */
async function compressImage(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1080 / bmp.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  let q = 0.8;
  let url = canvas.toDataURL('image/jpeg', q);
  while (url.length > 900_000 && q > 0.35) {
    q -= 0.15;
    url = canvas.toDataURL('image/jpeg', q);
  }
  return url;
}

/**
 * Phase 30 — add a social post. Admins publish at once; logged-in members'
 * posts wait for admin approval (the API decides by session). The screenshot
 * goes to storage via /api/upload; in demo mode (no storage) it is
 * compressed in the browser and kept with the post instead.
 */
export default function SocialSubmitForm({
  admin = false,
  onDone,
  onCancel,
}: {
  admin?: boolean;
  onDone?: (p: SocialPost) => void;
  /** Shows a বাতিল button next to the submit button. */
  onCancel?: () => void;
}) {
  const [platform, setPlatform] = useState('facebook');
  const [sourceName, setSourceName] = useState('');
  const [postUrl, setPostUrl] = useState('');
  const [category, setCategory] = useState('train');
  const [area, setArea] = useState<DistrictValue>({ division_id: 8, district_id: 1 });
  const [agoH, setAgoH] = useState(0);
  const [excerpt, setExcerpt] = useState('');
  const [shot, setShot] = useState<string | null>(null);
  const [important, setImportant] = useState(false);
  const [viral, setViral] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function pickFile(f: File | undefined) {
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      setMsg({ ok: false, text: 'শুধু ছবি (স্ক্রিনশট) দেওয়া যাবে' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append('files', f);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const d = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(d.urls) && d.urls[0]) setShot(d.urls[0]);
      else setShot(await compressImage(f));
    } catch {
      try {
        setShot(await compressImage(f));
      } catch {
        setMsg({ ok: false, text: 'ছবিটি পড়া যায়নি' });
      }
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/social-posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform,
          source_name: sourceName,
          post_url: postUrl,
          category,
          division_id: area.division_id,
          district_id: area.district_id,
          posted_at: new Date(Date.now() - agoH * 3_600_000).toISOString(),
          excerpt,
          screenshot_url: shot,
          is_important: important,
          is_viral: viral,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'পাঠানো যায়নি');
      setMsg({
        ok: true,
        text: d.status === 'pending' ? 'ধন্যবাদ! অ্যাডমিন যাচাই করলেই পোস্টটি দেখা যাবে।' : 'পোস্টটি প্রকাশ হয়েছে।',
      });
      setExcerpt('');
      setPostUrl('');
      setShot(null);
      setImportant(false);
      setViral(false);
      onDone?.(d as SocialPost);
    } catch (e2) {
      setMsg({ ok: false, text: e2 instanceof Error ? e2.message : 'পাঠানো যায়নি' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">প্ল্যাটফর্ম</span>
          <Select className={inputCls} value={platform} onChange={(e) => setPlatform(e.target.value)}>
            {SOCIAL_PLATFORMS.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </Select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">ক্যাটাগরি</span>
          <Select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
            {SOCIAL_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.emoji} {c.label}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">গ্রুপ / পেজের নাম *</span>
        <input className={inputCls} value={sourceName} onChange={(e) => setSourceName(e.target.value)} placeholder="যেমন: ময়মনসিংহ হেল্পলাইন" required maxLength={120} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">মূল পোস্টের লিংক</span>
        <input className={inputCls} value={postUrl} onChange={(e) => setPostUrl(e.target.value)} placeholder="https://facebook.com/groups/…" inputMode="url" />
      </label>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div>
          <span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">কোন জেলার পোস্ট</span>
          <DistrictPicker value={area} onChange={setArea} />
        </div>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">কখন পোস্ট হয়েছে</span>
          <Select className={inputCls} value={agoH} onChange={(e) => setAgoH(Number(e.target.value))}>
            {AGO.map((a) => (
              <option key={a.h} value={a.h}>
                {a.label}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">পোস্টের সারাংশ</span>
        <textarea
          className={`${inputCls} min-h-24`}
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
          placeholder="পোস্টে কী বলা হয়েছে — ছোট করে লিখুন (ব্যক্তিগত ফোন নম্বর বাদ দিন)"
          maxLength={1200}
        />
      </label>

      <div>
        <span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">স্ক্রিনশট</span>
        {shot ? (
          <div className="relative overflow-hidden rounded-2xl border border-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shot} alt="নির্বাচিত স্ক্রিনশট" className="max-h-64 w-full object-cover object-top" />
            <button type="button" onClick={() => setShot(null)} className="absolute right-2 top-2 rounded-full bg-black/60 px-3 py-1 text-[13px] font-semibold text-white">
              বাদ দিন
            </button>
          </div>
        ) : (
          <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-line-strong bg-overlay text-sm text-ink-soft transition hover:bg-overlay-strong">
            <IconCamera className="h-6 w-6" />
            স্ক্রিনশট বেছে নিন
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} />
          </label>
        )}
      </div>

      {admin && (
        <div className="flex flex-wrap gap-4 text-sm text-ink">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={important} onChange={(e) => setImportant(e.target.checked)} /> গুরুত্বপূর্ণ
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={viral} onChange={(e) => setViral(e.target.checked)} /> ভাইরাল
          </label>
        </div>
      )}

      {msg && (
        <p className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${msg.ok ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>
          {msg.text}
        </p>
      )}

      <div className={onCancel ? 'grid grid-cols-2 gap-3' : ''}>
        <button type="submit" disabled={busy} className="btn-gradient flex min-h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold disabled:opacity-60">
          <IconSend className="h-4 w-4" />
          {busy ? 'অপেক্ষা করুন…' : admin ? 'প্রকাশ করুন' : 'যাচাইয়ের জন্য পাঠান'}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={busy} className={`min-h-12 rounded-xl text-sm ${BTN_CANCEL}`}>
            বাতিল
          </button>
        )}
      </div>
    </form>
  );
}
