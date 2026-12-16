'use client';

import { useEffect, useRef, useState } from 'react';
import type { BrandKind } from '@/lib/settings';
import { BTN_CANCEL, BTN_EDIT } from './adminStyles';

type Status = Record<BrandKind, boolean>;

const SLOTS: { kind: BrandKind; title: string; hint: string; bg: string; max: number }[] = [
  { kind: 'logo', title: 'লোগো (সাদা / লাইট থিম)', hint: 'সাদা পটভূমিতে যেটা ভালো দেখায়। SVG হলে সবচেয়ে ভালো, নইলে PNG (স্বচ্ছ পটভূমি)।', bg: 'bg-white', max: 512 },
  { kind: 'logo-dark', title: 'লোগো (ডার্ক থিম)', hint: 'গাঢ় পটভূমিতে যেটা ভালো দেখায় (যেমন সাদা/হালকা রঙের লোগো)। না দিলে উপরের লোগোই চলবে।', bg: 'bg-[#101a2e]', max: 512 },
  { kind: 'favicon', title: 'ফেভিকন (ব্রাউজার ট্যাবের আইকন)', hint: 'চারকোনা ছবি, কমপক্ষে ৬৪×৬৪ — PNG বা SVG। ব্রাউজার পুরনোটা কিছুক্ষণ মনে রাখতে পারে।', bg: 'bg-[repeating-conic-gradient(#d8dde8_0_25%,#fff_0_50%)] [background-size:14px_14px]', max: 128 },
];

const LIMIT = 300_000; // bytes of the data URL we are willing to store

function readAsDataUrl(f: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(new Error('read'));
    r.readAsDataURL(f);
  });
}

/** A picked file → a data URL under the limit: SVG / ICO as they are, bitmaps shrunk (PNG keeps transparency). */
async function prepare(file: File, max: number): Promise<string> {
  if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
    const url = await readAsDataUrl(new Blob([await file.arrayBuffer()], { type: 'image/svg+xml' }));
    if (url.length > LIMIT) throw new Error('SVG ফাইলটি অনেক বড়');
    return url;
  }
  if (!file.type.startsWith('image/')) throw new Error('শুধু ছবি দেওয়া যাবে');
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * scale));
  c.height = Math.max(1, Math.round(bmp.height * scale));
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  let url = c.toDataURL('image/png');
  if (url.length > LIMIT) url = c.toDataURL('image/webp', 0.9);
  if (url.length > LIMIT) throw new Error('ছবিটি অনেক বড় — ছোট একটা ছবি দিন');
  return url;
}

/**
 * Admin "লোগো ও ফেভিকন": the site logo for the light and the dark theme, and
 * the browser-tab icon. A pick is saved at once; "ডিফল্ট" puts the built-in mark back.
 */
export default function AdminBrand() {
  const [status, setStatus] = useState<Status | null>(null);
  const [ver, setVer] = useState(() => String(Date.now()));
  const [busy, setBusy] = useState<BrandKind | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const inputs = useRef<Partial<Record<BrandKind, HTMLInputElement | null>>>({});

  useEffect(() => {
    fetch('/api/brand', { cache: 'no-store' })
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setStatus({ logo: false, 'logo-dark': false, favicon: false }));
  }, []);

  async function save(kind: BrandKind, image: string) {
    const res = await fetch('/api/brand', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, image }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || 'সংরক্ষণ করা যায়নি');
    setStatus(d);
    setVer(String(Date.now()));
  }

  async function pick(kind: BrandKind, max: number, f: File | undefined) {
    if (!f) return;
    setBusy(kind);
    setMsg(null);
    try {
      await save(kind, await prepare(f, max));
      setMsg({ ok: true, text: 'সংরক্ষণ হয়েছে ✓ — সাইটে এক মিনিটের মধ্যে দেখা যাবে' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'ছবিটি পড়া যায়নি' });
    } finally {
      setBusy(null);
      const el = inputs.current[kind];
      if (el) el.value = '';
    }
  }

  async function reset(kind: BrandKind) {
    setBusy(kind);
    setMsg(null);
    try {
      await save(kind, '');
      setMsg({ ok: true, text: 'ডিফল্ট ফিরে এসেছে ✓' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'সংরক্ষণ করা যায়নি' });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-5" data-testid="admin-brand">
      <h3 className="font-bold text-ink">লোগো ও ফেভিকন</h3>
      <p className="mt-1 text-xs text-ink-soft">ছবি বাছলেই সংরক্ষণ হয়ে যায় — আলাদা সেভ বাটন চাপতে হবে না।</p>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {SLOTS.map((s) => (
          <div key={s.kind} className="flex flex-col rounded-2xl border border-line bg-overlay p-3" data-testid={`brand-${s.kind}`}>
            <p className="text-sm font-bold text-ink">{s.title}</p>
            <div className={`mt-2 flex h-28 items-center justify-center rounded-xl border border-line ${s.bg}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/brand/${s.kind}?v=${ver}`} alt={s.title} className={s.kind === 'favicon' ? 'h-12 w-12 object-contain' : 'h-20 w-20 object-contain'} />
            </div>
            <p className="mt-2 flex-1 text-[11px] leading-relaxed text-ink-soft">{s.hint}</p>
            <p className="mt-1 text-[11px] font-semibold text-ink-soft">{status === null ? '…' : status[s.kind] ? '✅ নিজের ছবি' : 'ডিফল্ট ছবি'}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <input
                ref={(el) => {
                  inputs.current[s.kind] = el;
                }}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg,.ico"
                className="hidden"
                onChange={(e) => pick(s.kind, s.max, e.target.files?.[0])}
                data-testid={`brand-file-${s.kind}`}
              />
              <button type="button" disabled={busy !== null} onClick={() => inputs.current[s.kind]?.click()} className={BTN_EDIT}>
                {busy === s.kind ? '…' : '📁 ছবি বাছুন'}
              </button>
              {status?.[s.kind] && (
                <button type="button" disabled={busy !== null} onClick={() => reset(s.kind)} className={BTN_CANCEL}>
                  ↺ ডিফল্ট
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      {msg && <p className={`mt-3 text-sm font-semibold ${msg.ok ? 'text-emerald-500' : 'text-red-500'}`} role="status">{msg.text}</p>}
    </section>
  );
}
