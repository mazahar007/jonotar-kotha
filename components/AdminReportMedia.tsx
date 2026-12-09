'use client';

import { useState } from 'react';
import MediaThumbs from './MediaLightbox';
import { uploadImage } from '@/lib/image-client';
import { useConfirm } from '@/components/ConfirmProvider';

const MAX = 6;

/** Admin: add / remove the photos on a report (shown as thumbnails on the site). */
export default function AdminReportMedia({ id, urls, onSaved }: { id: number; urls: string[]; onSaved: () => void }) {
  const ask = useConfirm();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const list = urls.filter((u) => typeof u === 'string' && u && !u.startsWith('blob:'));

  async function save(next: string[]) {
    const res = await fetch(`/api/reports/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ media_urls: next }),
    });
    if (!res.ok) throw new Error('সংরক্ষণ করা যায়নি');
    onSaved();
  }

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setErr('');
    try {
      const room = MAX - list.length;
      const picked = Array.from(files).filter((f) => f.type.startsWith('image/')).slice(0, room);
      const uploaded: string[] = [];
      for (const f of picked) uploaded.push(await uploadImage(f, 1600));
      if (uploaded.length) await save([...list, ...uploaded]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'ছবি যোগ করা যায়নি');
    } finally {
      setBusy(false);
    }
  }

  async function remove(idx: number) {
    if (!(await ask({ message: 'এই ছবিটা রিপোর্ট থেকে মুছে যাবে।' }))) return;
    setBusy(true);
    try {
      await save(list.filter((_, i) => i !== idx));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'মোছা যায়নি');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 rounded-xl border border-line p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {list.length > 0 && <MediaThumbs urls={list} size="h-14 w-14" max={MAX} />}
        {list.length < MAX && (
          <label className={`flex h-14 cursor-pointer items-center justify-center rounded-xl border border-dashed border-line-strong px-3 text-xs font-bold text-ink-soft transition hover:bg-overlay ${busy ? 'pointer-events-none opacity-50' : ''}`}>
            {busy ? 'আপলোড হচ্ছে…' : '+ ছবি যোগ'}
            <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => add(e.target.files)} />
          </label>
        )}
      </div>
      {list.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {list.map((_, i) => (
            <button key={i} type="button" onClick={() => remove(i)} disabled={busy} className="rounded-full bg-red-500/10 px-2.5 py-1 text-[11px] font-bold text-red-300 hover:bg-red-500/20">
              ছবি {i + 1} মুছুন
            </button>
          ))}
        </div>
      )}
      {err && <p className="mt-2 text-xs font-semibold text-red-300">{err}</p>}
    </div>
  );
}
