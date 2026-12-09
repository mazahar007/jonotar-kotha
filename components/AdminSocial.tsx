'use client';

import { useCallback, useEffect, useState } from 'react';
import { categoryOf, type SocialPost } from '@/lib/social';
import { timeAgoBn } from '@/lib/time';
import SocialSubmitForm from './SocialSubmitForm';
import { useConfirm } from '@/components/ConfirmProvider';
import { BTN_CANCEL, BTN_DELETE, BTN_EDIT } from './adminStyles';

/**
 * Phase 30 — admin moderation for সোশ্যাল মিডিয়া লাইভ পোস্ট:
 * publish new posts, approve members' pending submissions, flag
 * গুরুত্বপূর্ণ/ভাইরাল, delete.
 */
export default function AdminSocial() {
  const [view, setView] = useState<'pending' | 'published'>('pending');
  const [rows, setRows] = useState<SocialPost[] | null>(null);
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    setRows(null);
    const url = view === 'pending' ? '/api/social-posts?status=pending&limit=100' : '/api/social-posts?hours=168&limit=100';
    const res = await fetch(url, { cache: 'no-store' });
    const d = await res.json().catch(() => []);
    setRows(Array.isArray(d) ? d : []);
  }, [view]);

  useEffect(() => {
    load();
  }, [load]);

  async function patch(id: number, body: Record<string, unknown>) {
    await fetch(`/api/social-posts/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    load();
  }

  const ask = useConfirm();
  async function remove(id: number) {
    if (!(await ask({ message: 'পোস্টটি মুছে যাবে।' }))) return;
    await fetch(`/api/social-posts/${id}`, { method: 'DELETE' });
    load();
  }

  const btn = 'rounded-lg px-3 py-1.5 text-xs font-bold transition';

  return (
    <div className="space-y-4">
      <p className="rounded-2xl border border-line bg-surface p-3.5 text-xs leading-relaxed text-ink-soft">
        ⏱ পোস্ট হওয়ার ৭ দিন পর প্রতিটি পোস্ট (অপেক্ষমাণগুলোও) স্ক্রিনশটসহ ডাটাবেস থেকে নিজে থেকেই মুছে যায়।
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {(['pending', 'published'] as const).map((v) => (
          <button key={v} onClick={() => setView(v)} className={`${btn} ${view === v ? 'bg-brand text-white' : 'bg-surface text-ink-soft'}`}>
            {v === 'pending' ? 'অনুমোদনের অপেক্ষায়' : 'প্রকাশিত (৭ দিন)'}
          </button>
        ))}
        <button onClick={() => setShowForm((s) => !s)} className={`${btn} btn-gradient ml-auto`}>
          {showForm ? 'ফর্ম বন্ধ করুন' : '+ নতুন পোস্ট প্রকাশ করুন'}
        </button>
      </div>

      {showForm && (
        <div className="rounded-2xl border border-line bg-surface p-4">
          <SocialSubmitForm admin onDone={() => load()} onCancel={() => setShowForm(false)} />
        </div>
      )}

      {rows === null ? (
        <p className="py-6 text-center text-sm text-ink-soft">লোড হচ্ছে…</p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-ink-soft">
          {view === 'pending' ? 'অপেক্ষমাণ কোনো পোস্ট নেই।' : 'কোনো পোস্ট নেই।'}
        </p>
      ) : (
        <div className="space-y-3">
          {rows.map((p) => (
            <div key={p.id} className="flex gap-3 rounded-2xl border border-line bg-surface p-3">
              {p.screenshot_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.screenshot_url} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover object-top" />
              ) : (
                <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-overlay text-2xl">{categoryOf(p.category).emoji}</span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-ink">{p.source_name}</p>
                <p className="text-xs text-ink-soft">
                  {categoryOf(p.category).label} · {timeAgoBn(p.posted_at)}
                  {p.district_name ? ` · ${p.district_name}` : ''}
                  {p.is_demo ? ' · নমুনা' : ''}
                </p>
                <p className="mt-1 line-clamp-2 text-sm text-ink-soft">{p.excerpt}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {p.status === 'pending' && (
                    <button onClick={() => patch(p.id, { status: 'published' })} className={`${btn} bg-emerald-600 text-white`}>
                      অনুমোদন দিন
                    </button>
                  )}
                  <button onClick={() => patch(p.id, { is_important: !p.is_important })} className={`${btn} ${p.is_important ? 'bg-red-600 text-white' : 'bg-overlay text-ink'}`}>
                    গুরুত্বপূর্ণ {p.is_important ? '✓' : ''}
                  </button>
                  <button onClick={() => patch(p.id, { is_viral: !p.is_viral })} className={`${btn} ${p.is_viral ? 'bg-amber-500 text-white' : 'bg-overlay text-ink'}`}>
                    ভাইরাল {p.is_viral ? '✓' : ''}
                  </button>
                  {p.post_url && (
                    <a href={p.post_url} target="_blank" rel="noopener noreferrer" className={`${btn} bg-overlay text-brand`}>
                      মূল পোস্ট ↗
                    </a>
                  )}
                  <button onClick={() => remove(p.id)} className={BTN_DELETE}>
                    মুছুন
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
