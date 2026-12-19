'use client';

import { useEffect, useState } from 'react';
import { MemberPicker, type Found } from './AdminAgroExtras';
import { timeAgoBn } from '@/lib/time';

const post = (body: unknown) => fetch('/api/admin/agro', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

/** Admin → চাকরির বাজার: ✓ যাচাইকৃত নিয়োগকর্তা (the badge on their posts) and the suspicious-post reports. */
export default function AdminJobsExtras() {
  const [open, setOpen] = useState<'rep' | 'emp' | null>(null);
  const [reports, setReports] = useState<{ id: number; listing_id: number; title: string; reason: string; reporter: string | null; created_at: string; reports: number }[] | null>(null);
  const [vs, setVs] = useState<{ member_id: number; name: string | null; note: string }[]>([]);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (open === 'rep' && reports === null) fetch('/api/admin/jobs?what=reports').then((r) => r.json()).then((d) => setReports(Array.isArray(d) ? d : [])).catch(() => setReports([]));
    if (open === 'emp') fetch('/api/admin/agro?what=verified').then((r) => r.json()).then((d) => setVs(Array.isArray(d) ? d : [])).catch(() => setVs([]));
  }, [open, reports]);

  const Fold = ({ id, emoji, title, sub, children }: { id: 'rep' | 'emp'; emoji: string; title: string; sub: string; children: React.ReactNode }) => (
    <section className="rounded-2xl border border-line bg-surface" data-testid={`admin-jobs-${id}`}>
      <button type="button" onClick={() => setOpen(open === id ? null : id)} className="flex w-full items-center gap-3 p-4 text-left">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-lg">{emoji}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-ink">{title}</span>
          <span className="block text-xs text-ink-soft">{sub}</span>
        </span>
        <span className="text-sm text-ink-soft">{open === id ? '▴' : '▾'}</span>
      </button>
      {open === id && <div className="space-y-3 border-t border-line p-4">{children}</div>}
    </section>
  );

  return (
    <div className="space-y-3">
      <Fold id="rep" emoji="🚩" title="সন্দেহজনক পোস্টের রিপোর্ট" sub="সদস্যদের রিপোর্ট — ৩ জন রিপোর্ট করলে পোস্ট নিজে ‘অপেক্ষায়’ তালিকায় ফিরে যায়">
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {(reports ?? []).map((r) => (
            <li key={r.id} className="p-3 text-sm">
              <b className="text-ink">{r.title}</b> <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[11px] font-bold text-red-500">{r.reports}টি রিপোর্ট</span>
              <span className="block text-xs text-ink-soft">
                “{r.reason || 'কারণ লেখা নেই'}” — {r.reporter ?? 'সদস্য'} · {timeAgoBn(r.created_at)} · বিজ্ঞাপন #{r.listing_id}
              </span>
            </li>
          ))}
          {reports && !reports.length && <li className="p-4 text-center text-sm text-ink-soft">কোনো রিপোর্ট নেই</li>}
        </ul>
      </Fold>
      <Fold id="emp" emoji="✅" title="যাচাইকৃত নিয়োগকর্তা" sub="যাঁর প্রতিষ্ঠান আপনি যাচাই করেছেন — তাঁর চাকরির পোস্টে ✓ ব্যাজ দেখায়">
        <MemberPicker
          onPick={async (m: Found) => {
            const r = await post({ action: 'verify', member_id: m.id, on: true });
            setMsg(r.ok ? `✅ ${m.name}-কে ব্যাজ দেওয়া হয়েছে` : (await r.json().catch(() => ({}))).error || 'হয়নি');
            fetch('/api/admin/agro?what=verified').then((x) => x.json()).then((d) => setVs(Array.isArray(d) ? d : []));
          }}
        />
        {msg && <p className="text-sm font-semibold text-ink">{msg}</p>}
        <ul className="flex flex-wrap gap-2">
          {vs.map((v) => (
            <li key={v.member_id} className="flex items-center gap-2 rounded-full bg-emerald-500/12 px-3 py-1 text-sm">
              <b className="text-ink">✓ {v.name ?? `#${v.member_id}`}</b>
              <button onClick={async () => (await post({ action: 'verify', member_id: v.member_id, on: false }), setVs(vs.filter((x) => x.member_id !== v.member_id)))} className="text-xs font-bold text-red-500" aria-label="সরান">
                ✕
              </button>
            </li>
          ))}
        </ul>
        <p className="text-[11px] text-ink-soft">এই ব্যাজ এগ্রো হাবের “যাচাইকৃত বিক্রেতা” ব্যাজের সাথে একই — একজনকে একবার দিলেই দুই জায়গায় দেখায়।</p>
      </Fold>
    </div>
  );
}
