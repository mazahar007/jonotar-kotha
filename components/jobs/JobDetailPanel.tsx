'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { getStoredToken, useMember } from '@/lib/member';
import { APP_STATUS_BN, type JobMeta } from '@/lib/jobs-types';
import type { Listing } from '@/lib/listings-types';

const hdr = (): Record<string, string> => {
  const t = getStoredToken();
  return { 'Content-Type': 'application/json', ...(t ? { 'x-member-token': t } : {}) };
};
const inputCls = 'w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-brand';

/** In a job's detail sheet: employer + ✓ badge, apply from the site, save, report. */
export default function JobDetailPanel({ l }: { l: Listing }) {
  const { member } = useMember();
  const [meta, setMeta] = useState<JobMeta | null>(null);
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [rep, setRep] = useState(false);
  const [reason, setReason] = useState('');

  const load = useCallback(() => {
    fetch(`/api/jobs/meta/${l.id}`, { headers: hdr() })
      .then((r) => (r.ok ? r.json() : null))
      .then(setMeta)
      .catch(() => setMeta(null));
  }, [l.id]);
  useEffect(load, [load]);

  async function call(url: string, body: unknown, okText: string) {
    setMsg(null);
    setBusy(true);
    const res = await fetch(url, { method: 'POST', headers: hdr(), body: JSON.stringify(body) }).catch(() => null);
    setBusy(false);
    const d = await res?.json().catch(() => ({}));
    if (!res?.ok) {
      setMsg({ ok: false, text: d?.error || 'হয়নি' });
      return false;
    }
    setMsg({ ok: true, text: okText });
    load();
    return true;
  }

  if (!meta) return <div className="h-16 animate-pulse rounded-2xl bg-overlay" />;
  const closed = !!l.expires_at && +new Date(l.expires_at) < Date.now();
  const next = `/signin?returnTo=${encodeURIComponent('/jobs')}`;

  return (
    <div className="space-y-3" data-testid="job-panel">
      {meta.employer && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-ink">
          <span className="text-ink-soft">পোস্ট করেছেন:</span> <b>{meta.employer.name ?? 'সদস্য'}</b>
          {meta.employer.verified && <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">✓ যাচাইকৃত নিয়োগকর্তা</span>}
        </p>
      )}

      {meta.is_owner ? (
        <p className="rounded-2xl bg-overlay px-4 py-3 text-sm text-ink">
          এটা আপনার পোস্ট — {meta.applicants ?? 0}টি আবেদন।{' '}
          <Link href="/jobs/me?tab=posts" className="font-bold text-brand underline">
            আবেদনকারীদের দেখুন
          </Link>
        </p>
      ) : meta.applied ? (
        <p className="rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm text-ink" data-testid="job-applied">
          ✅ আপনি আবেদন করেছেন — <b>{APP_STATUS_BN[meta.applied.status]}</b>
          {meta.applied.employer_note && <span className="mt-1 block rounded-xl bg-surface px-3 py-2">নিয়োগকর্তার বার্তা: “{meta.applied.employer_note}”</span>}
        </p>
      ) : closed ? (
        <p className="text-sm font-semibold text-ink-soft">আবেদনের সময় শেষ।</p>
      ) : !member ? (
        <Link href={next} className="btn-gradient flex min-h-11 items-center justify-center rounded-xl text-sm font-bold text-white">
          লগইন করে এখানেই আবেদন করুন
        </Link>
      ) : !meta.has_profile ? (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-ink">
          আবেদন করতে আগে আপনার ছোট একটা <b>চাকরির প্রোফাইল</b> (শিক্ষা, দক্ষতা, অভিজ্ঞতা) বানাতে হবে — একবারই, সব আবেদনে কাজে লাগবে।
          <Link href="/jobs/me?tab=profile" className="mt-2 flex min-h-11 items-center justify-center rounded-xl bg-amber-500 text-sm font-bold text-white">
            প্রোফাইল বানান
          </Link>
        </div>
      ) : open ? (
        <div className="space-y-2 rounded-2xl border border-line bg-overlay/50 p-3">
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={500} placeholder="নিয়োগকর্তাকে ছোট একটা বার্তা (ঐচ্ছিক, ফোন নম্বর নয়) — যেমন কেন আপনি উপযুক্ত" className={inputCls} data-testid="apply-note" />
          <div className="flex gap-2">
            <button disabled={busy} onClick={async () => (await call('/api/jobs/apply', { listing_id: l.id, note }, '✅ আবেদন পাঠানো হয়েছে')) && setOpen(false)} className="btn-gradient min-h-11 flex-1 rounded-xl text-sm font-bold text-white disabled:opacity-60" data-testid="apply-send">
              {busy ? 'পাঠানো হচ্ছে…' : 'আবেদন পাঠান'}
            </button>
            <button onClick={() => setOpen(false)} className="min-h-11 rounded-xl border border-line px-4 text-sm font-bold text-ink-soft">
              বাতিল
            </button>
          </div>
          <p className="text-xs text-ink-soft">নিয়োগকর্তা আপনার প্রোফাইল দেখবেন; ফোন নম্বর বা ইমেইল দেখবেন না। উত্তর অ্যাপের নোটিফিকেশনে আসবে।</p>
        </div>
      ) : (
        <button onClick={() => setOpen(true)} className="btn-gradient flex min-h-11 w-full items-center justify-center rounded-xl text-sm font-bold text-white" data-testid="apply-open">
          📨 এখানেই আবেদন করুন
        </button>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {member && !meta.is_owner && (
          <button disabled={busy} onClick={() => call('/api/jobs/save', { listing_id: l.id }, meta.saved ? 'সেভ থেকে সরানো হয়েছে' : '🔖 সেভ করা হয়েছে')} className={`rounded-full px-4 py-2 text-[13px] font-bold ${meta.saved ? 'bg-brand text-white' : 'bg-overlay text-ink-soft'}`} data-testid="job-save">
            {meta.saved ? '🔖 সেভ করা আছে' : '🔖 সেভ করুন'}
          </button>
        )}
        {member && !meta.is_owner && !meta.reported && (
          <button onClick={() => setRep(!rep)} className="rounded-full px-3 py-2 text-[13px] font-semibold text-ink-soft underline-offset-2 hover:underline">
            🚩 সন্দেহজনক? রিপোর্ট করুন
          </button>
        )}
        {meta.reported && <span className="text-[13px] text-ink-soft">রিপোর্ট করা হয়েছে</span>}
      </div>
      {rep && (
        <div className="flex gap-2">
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="কেন সন্দেহ? (যেমন: অগ্রিম টাকা চাইছে)" className={inputCls} />
          <button onClick={async () => (await call('/api/jobs/report', { listing_id: l.id, reason }, 'রিপোর্ট পাঠানো হয়েছে — ধন্যবাদ')) && setRep(false)} className="shrink-0 rounded-xl bg-red-500 px-4 text-sm font-bold text-white" data-testid="job-report-send">
            পাঠান
          </button>
        </div>
      )}
      {msg && <p className={`rounded-xl px-3 py-2 text-sm font-semibold ${msg.ok ? 'bg-emerald-500/12 text-[color:var(--chip-green-tx)]' : 'bg-red-500/10 text-[color:var(--chip-red-tx)]'}`}>{msg.text}</p>}
    </div>
  );
}
