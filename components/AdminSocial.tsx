'use client';

import { ListSkeleton } from '@/components/Skeleton';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { categoryOf, type SocialPost } from '@/lib/social';
import { bnNum, timeAgoBn } from '@/lib/time';

const PER_PAGE = 15;

/** Local calendar day key (YYYY-MM-DD) of a timestamp. */
function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The last 7 days, today first. */
function lastSevenDays(): { key: string; label: string }[] {
  const out = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = dayKey(d.toISOString());
    const label = i === 0 ? 'আজ' : i === 1 ? 'গতকাল' : d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
    out.push({ key, label });
  }
  return out;
}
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
  const [day, setDay] = useState<string>('all');
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setRows(null);
    const url = view === 'pending' ? '/api/social-posts?status=pending&limit=2000' : '/api/social-posts?hours=168&limit=2000';
    const res = await fetch(url, { cache: 'no-store' });
    const d = await res.json().catch(() => []);
    setRows(Array.isArray(d) ? d : []);
  }, [view]);

  useEffect(() => {
    load();
  }, [load]);

  // New tab or day → back to page 1.
  useEffect(() => setPage(1), [view, day]);

  const days = useMemo(() => lastSevenDays(), []);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of rows ?? []) {
      const k = dayKey(p.posted_at);
      c[k] = (c[k] ?? 0) + 1;
    }
    return c;
  }, [rows]);
  const filtered = useMemo(
    () =>
      (rows ?? [])
        .filter((p) => day === 'all' || dayKey(p.posted_at) === day)
        .sort((a, b) => b.posted_at.localeCompare(a.posted_at)),
    [rows, day]
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const cur = Math.min(page, pages);
  const pageRows = filtered.slice((cur - 1) * PER_PAGE, cur * PER_PAGE);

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

      {/* date-wise: the last 7 days */}
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" data-testid="social-days">
        {[{ key: 'all', label: 'সব (৭ দিন)' }, ...days].map((d) => {
          const n = d.key === 'all' ? rows?.length ?? 0 : counts[d.key] ?? 0;
          return (
            <button
              key={d.key}
              onClick={() => setDay(d.key)}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                day === d.key ? 'border-brand bg-brand text-white' : 'border-line bg-surface text-ink-soft hover:text-ink'
              }`}
            >
              {d.label}
              <span className={`rounded-full px-1.5 text-[10px] ${day === d.key ? 'bg-white/25' : 'bg-overlay'}`}>{bnNum(n)}</span>
            </button>
          );
        })}
      </div>

      {showForm && (
        <div className="rounded-2xl border border-line bg-surface p-4">
          <SocialSubmitForm admin onDone={() => load()} onCancel={() => setShowForm(false)} />
        </div>
      )}

      {rows === null ? (
        <ListSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-ink-soft">
          {day !== 'all' ? 'এই দিনে কোনো পোস্ট নেই।' : view === 'pending' ? 'অপেক্ষমাণ কোনো পোস্ট নেই।' : 'কোনো পোস্ট নেই।'}
        </p>
      ) : (
        <div className="space-y-3">
          <p className="text-xs font-semibold text-ink-soft">
            মোট {bnNum(filtered.length)}টি পোস্ট · দেখানো হচ্ছে {bnNum((cur - 1) * PER_PAGE + 1)}–{bnNum(Math.min(cur * PER_PAGE, filtered.length))}
          </p>
          {pageRows.map((p) => (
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
          {pages > 1 && (
            <nav className="flex flex-wrap items-center justify-center gap-1.5 pt-2" aria-label="পেজ" data-testid="social-pager">
              <button disabled={cur === 1} onClick={() => setPage(cur - 1)} className={`${btn} border border-line bg-surface text-ink disabled:opacity-40`}>
                ‹ আগের
              </button>
              {Array.from({ length: pages }, (_, k) => k + 1)
                .filter((n) => n === 1 || n === pages || Math.abs(n - cur) <= 1)
                .map((n, idx, arr) => (
                  <span key={n} className="flex items-center gap-1.5">
                    {idx > 0 && n - arr[idx - 1] > 1 && <span className="text-xs text-ink-soft">…</span>}
                    <button
                      onClick={() => setPage(n)}
                      aria-current={n === cur ? 'page' : undefined}
                      className={`${btn} min-w-8 ${n === cur ? 'bg-brand text-white' : 'border border-line bg-surface text-ink'}`}
                    >
                      {bnNum(n)}
                    </button>
                  </span>
                ))}
              <button disabled={cur === pages} onClick={() => setPage(cur + 1)} className={`${btn} border border-line bg-surface text-ink disabled:opacity-40`}>
                পরের ›
              </button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
