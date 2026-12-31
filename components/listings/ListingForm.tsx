'use client';

import { useState } from 'react';
import AreaFilter, { NO_AREA, type AreaValue } from './AreaFilter';
import { IconX } from '../icons';
import { getStoredToken } from '@/lib/member';
import { uploadImage } from '@/lib/image-client';
import { KINDS, type Listing, type ListingKind } from '@/lib/listings-types';

const inputCls = 'w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-brand';

/**
 * Post (member → waits for admin) or add/edit (admin → published) a listing.
 * Shown as a sheet on phones and a dialog on wide screens.
 */
export default function ListingForm({
  kind,
  admin = false,
  initial,
  defaultArea,
  lockCategory,
  onClose,
  onSaved,
}: {
  kind: ListingKind;
  admin?: boolean;
  initial?: Listing | null;
  defaultArea?: AreaValue;
  lockCategory?: string;
  onClose: () => void;
  onSaved: (l: Listing) => void;
}) {
  const cfg = KINDS[kind];
  const side = cfg.extra.find((f) => f.key === 'side');
  const [category, setCategory] = useState(initial?.category ?? lockCategory ?? '');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [body, setBody] = useState(initial?.body ?? '');
  const [link, setLink] = useState(initial?.link ?? '');
  const [image, setImage] = useState(initial?.image ?? '');
  const [extra, setExtra] = useState<Record<string, string>>(
    Object.fromEntries(Object.entries(initial?.extra ?? {}).map(([k, v]) => [k, String(v)]))
  );
  const [date, setDate] = useState(initial?.expires_at ? new Date(initial.expires_at).toISOString().slice(0, 10) : '');
  const [area, setArea] = useState<AreaValue>(
    initial
      ? { division: initial.division_id, district: initial.district_id, upazila: initial.upazila_id, union: initial.union_id }
      : defaultArea ?? NO_AREA
  );
  /** the picture of a paper hides its number */
  const [covered, setCovered] = useState(admin);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState('');

  async function pick(f?: File) {
    if (!f) return;
    setUploading(true);
    setMsg('');
    try {
      setImage(await uploadImage(f, 1280));
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'ছবি দেওয়া যায়নি');
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    setMsg('');
    if (side && !extra.side) return setMsg('হারিয়েছে, না পেয়েছেন, বেছে দিন');
    if (!category) return setMsg('একটা ধরন বাছুন');
    if (kind === 'lost' && image && category === 'কাগজপত্র' && !covered) return setMsg('ছবিতে কাগজের নম্বর ঢাকা আছে কিনা দেখে টিক দিন');
    if (title.trim().length < 3) return setMsg(`${cfg.titleLabel} লিখুন`);
    if (!area.district) return setMsg('এলাকা বাছুন (অন্তত জেলা)');
    setBusy(true);
    const payload = {
      kind,
      category,
      title,
      body,
      link,
      image,
      extra,
      expires_at: date || null,
      division_id: area.division,
      district_id: area.district,
      upazila_id: area.upazila,
      union_id: area.union,
    };
    try {
      const t = getStoredToken();
      const res = await fetch(initial ? `/api/admin/listings/${initial.id}` : '/api/listings', {
        method: initial ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json', ...(admin ? { 'x-as-admin': '1' } : t ? { 'x-member-token': t } : {}) },
        body: JSON.stringify(payload),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'পাঠানো যায়নি');
      onSaved(d as Listing);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'পাঠানো যায়নি');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[85] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" data-testid="listing-form">
      <button type="button" aria-label="বন্ধ করুন" onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative max-h-[94dvh] w-full overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-2xl sm:max-w-2xl sm:rounded-3xl sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-ink">
              {cfg.emoji} {initial ? 'সম্পাদনা' : admin ? `${cfg.title} — নতুন যোগ` : cfg.postCta.replace('＋ ', '')}
            </h2>
            {!admin && <p className="mt-0.5 text-[13px] text-ink-soft">{cfg.chatOnly ? 'এডমিন দেখে প্রকাশ করবেন। আগ্রহীরা এই সাইটের বার্তায় যোগাযোগ করবেন, তাই ফোন নম্বর বা ইমেইল লিখবেন না।' : 'এডমিন দেখে প্রকাশ করবেন। ফোন নম্বর বা ইমেইল লিখবেন না — যোগাযোগের জন্য লিংক বা ঠিকানা দিন।'}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="rounded-full p-2 text-ink-soft hover:bg-overlay">
            <IconX className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          {cfg.warn && !admin && (
            <p className="rounded-2xl border-2 border-amber-500/40 px-3.5 py-2.5 text-[15px] leading-relaxed text-ink" data-testid="form-warn">
              ⚠️ <b>{cfg.warn.title}।</b> {kind === 'lost' ? 'ছবি দিলে কাগজের নম্বর আর ঠিকানা ঢেকে তুলুন।' : ''}
            </p>
          )}
          {side && (
            <div className="grid grid-cols-2 gap-2" role="group" aria-label={side.label}>
              {side.options!.map((o) => (
                <button key={o} type="button" onClick={() => setExtra({ ...extra, side: o })} aria-pressed={extra.side === o} className="jk-pick" data-testid={`side-${o}`}>
                  <span className="text-2xl" aria-hidden>{o === 'হারিয়েছে' ? '🔎' : '🤲'}</span>
                  <span className="block font-bold">{o === 'হারিয়েছে' ? 'আমার হারিয়েছে' : 'আমি পেয়েছি'}</span>
                </button>
              ))}
            </div>
          )}
          <div>
            <span className="mb-1.5 block text-[13px] font-bold text-ink-soft">ধরন</span>
            <div className="flex flex-wrap gap-1.5">
              {cfg.categories.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setCategory(c.key)}
                  aria-pressed={category === c.key}
                  className={`rounded-full px-3 py-1.5 text-[13px] font-bold transition ${category === c.key ? 'bg-brand text-white' : 'bg-overlay text-ink-soft hover:text-ink'}`}
                >
                  {c.emoji} {c.key}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="mb-1 block text-[13px] font-bold text-ink-soft">{cfg.titleLabel}</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={cfg.titlePlaceholder} maxLength={140} className={inputCls} data-testid="listing-title" />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            {cfg.extra.filter((f) => f !== side).map((f) => (
              <label key={f.key} className={`block ${f.key === 'how_to_go' || f.key === 'map' ? 'sm:col-span-2' : ''}`}>
                <span className="mb-1 block text-[13px] font-bold text-ink-soft">{f.label}</span>
                {f.type === 'select' ? (
                  <select value={extra[f.key] ?? ''} onChange={(e) => setExtra({ ...extra, [f.key]: e.target.value })} className={inputCls}>
                    <option value="">—</option>
                    {f.options?.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={extra[f.key] ?? ''}
                    onChange={(e) => setExtra({ ...extra, [f.key]: e.target.value })}
                    placeholder={f.placeholder}
                    inputMode={f.type === 'number' ? 'decimal' : undefined}
                    className={inputCls}
                  />
                )}
              </label>
            ))}
            {cfg.dateLabel && (
              <label className="block">
                <span className="mb-1 block text-[13px] font-bold text-ink-soft">{cfg.dateLabel}</span>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
              </label>
            )}
          </div>

          <div>
            <span className="mb-1.5 block text-[13px] font-bold text-ink-soft">এলাকা (অন্তত জেলা)</span>
            <AreaFilter value={area} onChange={setArea} depth={cfg.depth} allLabel="বাছুন —" compact />
          </div>

          <label className="block">
            <span className="mb-1 block text-[13px] font-bold text-ink-soft">{cfg.bodyLabel}</span>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} maxLength={3000} className={inputCls} />
          </label>

          <div className="flex flex-wrap items-center gap-3">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image} alt="" className="aspect-[16/10] w-40 rounded-xl border border-line object-cover" />
            ) : (
              <span className="flex aspect-[16/10] w-40 items-center justify-center rounded-xl border border-dashed border-line text-[13px] text-ink-soft">ছবি নেই</span>
            )}
            <div className="flex flex-col gap-2">
              <label className="cursor-pointer rounded-xl border border-brand/40 px-3 py-1.5 text-[13px] font-bold text-brand hover:bg-brand/10">
                {uploading ? 'আপলোড হচ্ছে…' : image ? 'ছবি বদলান' : '📷 ছবি দিন'}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
              </label>
              {image && (
                <button type="button" onClick={() => setImage('')} className="rounded-xl px-3 py-1.5 text-[13px] font-bold text-[color:var(--chip-red-tx)] hover:bg-red-500/10">
                  ছবি সরান
                </button>
              )}
            </div>
          </div>

          {kind === 'lost' && image && category === 'কাগজপত্র' && (
            <label className="flex min-h-11 items-center gap-3 text-[15px] font-semibold text-ink">
              <input type="checkbox" checked={covered} onChange={(e) => setCovered(e.target.checked)} className="h-6 w-6 shrink-0" data-testid="covered" />
              ছবিতে এনআইডি বা কার্ডের পুরো নম্বর দেখা যায় না
            </label>
          )}

          {!cfg.chatOnly && (
            <label className="block">
              <span className="mb-1 block text-[13px] font-bold text-ink-soft">{cfg.linkLabel}</span>
              <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" className={inputCls} />
            </label>
          )}

          {msg && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm font-semibold text-[color:var(--chip-red-tx)]">{msg}</p>}

          <div className="flex gap-2">
            <button type="button" onClick={save} disabled={busy || uploading} className="btn-gradient min-h-11 flex-1 rounded-xl px-5 text-sm font-bold text-white disabled:opacity-60" data-testid="listing-save">
              {busy ? 'পাঠানো হচ্ছে…' : initial ? 'সংরক্ষণ করুন' : admin ? 'প্রকাশ করুন' : 'এডমিনের কাছে পাঠান'}
            </button>
            <button type="button" onClick={onClose} className="min-h-11 rounded-xl border border-line px-5 text-sm font-bold text-ink-soft">
              বাতিল
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
