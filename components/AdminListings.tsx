'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import AreaFilter, { NO_AREA, type AreaValue } from './listings/AreaFilter';
import ListingForm from './listings/ListingForm';
import { ListingDetail, catEmoji } from './listings/ListingCard';
import { bnNum, timeAgoBn } from '@/lib/time';
import { KINDS, isDone, type Listing, type ListingKind, type ListingStatus } from '@/lib/listings-types';

type StatusTab = ListingStatus | 'all';
const STATUS: { key: StatusTab; label: string }[] = [
  { key: 'pending', label: 'অপেক্ষায়' },
  { key: 'approved', label: 'প্রকাশিত' },
  { key: 'rejected', label: 'বাতিল' },
  { key: 'all', label: 'সব' },
];
const CHIP: Record<ListingStatus, string> = {
  pending: 'bg-amber-500/15 text-amber-500',
  approved: 'bg-emerald-500/15 text-emerald-500',
  rejected: 'bg-red-500/15 text-red-500',
};

/** Admin for চাকরির বাজার / এগ্রো বিজনেস হাব / ভ্রমণ গাইড: approve members' posts, add, edit, delete. */
export default function AdminListings({ kind }: { kind: ListingKind }) {
  const cfg = KINDS[kind];
  const [status, setStatus] = useState<StatusTab>(cfg.memberCanPost ? 'pending' : 'approved');
  const [area, setArea] = useState<AreaValue>(NO_AREA);
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Listing[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [pending, setPending] = useState<Record<ListingKind, number> | null>(null);
  const [editing, setEditing] = useState<Listing | 'new' | null>(null);
  const [view, setView] = useState<Listing | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const req = useRef(0);

  const url = useCallback(
    (cursor?: string | null) => {
      const u = new URLSearchParams({ kind, status, fresh: String(Date.now()) });
      if (area.union) u.set('union', String(area.union));
      else if (area.upazila) u.set('upazila', String(area.upazila));
      else if (area.district) u.set('district', String(area.district));
      else if (area.division) u.set('division', String(area.division));
      if (cat) u.set('category', cat);
      if (q.trim()) u.set('q', q.trim());
      if (cursor) u.set('cursor', cursor);
      return `/api/admin/listings?${u}`;
    },
    [kind, status, area, cat, q]
  );

  const load = useCallback(async () => {
    const id = ++req.current;
    setRows(null);
    const d = await fetch(url())
      .then((r) => r.json())
      .catch(() => null);
    if (id !== req.current) return;
    if (d?.error) setMsg(d.error);
    setRows(d?.rows ?? []);
    setNext(d?.next ?? null);
    if (d?.pending) setPending(d.pending);
    if (d?.needs_sql) setMsg('listings টেবিল নেই — Supabase SQL Editor-এ supabase/schema-v32-listings.sql চালান');
  }, [url]);

  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  async function more() {
    if (!next) return;
    const d = await fetch(url(next))
      .then((r) => r.json())
      .catch(() => null);
    setRows((c) => [...(c ?? []), ...(d?.rows ?? [])]);
    setNext(d?.next ?? null);
  }

  async function act(l: Listing, patch: Partial<Listing> | 'delete') {
    if (patch === 'delete' && !confirm(`"${l.title}" মুছে ফেলবেন?`)) return;
    setBusy(l.id);
    setMsg('');
    const res = await fetch(`/api/admin/listings/${l.id}`, {
      method: patch === 'delete' ? 'DELETE' : 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: patch === 'delete' ? undefined : JSON.stringify(patch),
    }).catch(() => null);
    setBusy(null);
    if (!res?.ok) {
      const d = await res?.json().catch(() => ({}));
      setMsg(d?.error || 'কাজটা হয়নি');
      return;
    }
    if (patch === 'delete' || (patch.status && status !== 'all' && patch.status !== status)) setRows((c) => (c ?? []).filter((x) => x.id !== l.id));
    else {
      const upd = (await res.json()) as Listing;
      setRows((c) => (c ?? []).map((x) => (x.id === l.id ? upd : x)));
    }
    if (patch !== 'delete' && patch.status && pending) {
      const was = l.status === 'pending' ? -1 : 0;
      const now = patch.status === 'pending' ? 1 : 0;
      setPending({ ...pending, [kind]: Math.max(0, pending[kind] + was + now) });
    }
  }

  /** found / rented / hired, or back again */
  async function finish(l: Listing) {
    setBusy(l.id);
    const res = await fetch(`/api/listings/${l.id}/done`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-as-admin': '1' }, body: JSON.stringify({ done: !isDone(l) }) }).catch(() => null);
    setBusy(null);
    const d = await res?.json().catch(() => null);
    if (!res?.ok) return setMsg(d?.error || 'কাজটা হয়নি');
    setRows((c) => (c ?? []).map((x) => (x.id === l.id ? (d as Listing) : x)));
  }

  return (
    <div className="space-y-4" data-testid={`admin-listings-${kind}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
        <div>
          <h2 className="text-lg font-extrabold text-ink">
            {cfg.emoji} {cfg.title}
          </h2>
          <p className="text-xs text-ink-soft">সদস্যদের পোস্ট এখানে অনুমোদনের জন্য আসে। আপনার যোগ করা পোস্ট সাথে সাথে প্রকাশ হয়।{kind === 'lost' ? ' অনুমোদনের আগে ছবিতে এনআইডি বা কার্ডের পুরো নম্বর আছে কিনা দেখুন।' : ''}</p>
        </div>
        <button onClick={() => setEditing('new')} className="btn-gradient min-h-11 rounded-xl px-5 text-sm font-bold text-white" data-testid="admin-listing-new">
          ＋ নতুন যোগ করুন
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS.map((s) => (
          <button
            key={s.key}
            onClick={() => setStatus(s.key)}
            aria-pressed={status === s.key}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold transition ${status === s.key ? 'bg-brand text-white' : 'border border-line bg-surface text-ink-soft hover:text-ink'}`}
          >
            {s.label}
            {s.key === 'pending' && pending && pending[kind] > 0 && (
              <span className={`rounded-full px-1.5 text-[11px] ${status === 'pending' ? 'bg-white/25' : 'bg-amber-500 text-white'}`}>{bnNum(pending[kind])}</span>
            )}
          </button>
        ))}
      </div>

      <div className="space-y-3 rounded-2xl border border-line bg-surface p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="শিরোনাম দিয়ে খুঁজুন" className="min-h-11 flex-1 rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:border-brand" />
          <select value={cat} onChange={(e) => setCat(e.target.value)} className="min-h-11 rounded-xl border border-line bg-surface px-3 text-sm">
            <option value="">সব ধরন</option>
            {cfg.categories.map((c) => (
              <option key={c.key} value={c.key}>
                {c.emoji} {c.key}
              </option>
            ))}
          </select>
        </div>
        <AreaFilter value={area} onChange={setArea} depth={cfg.depth} compact />
      </div>

      {msg && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-600">{msg}</p>}

      {rows === null ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl bg-overlay" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-ink-soft">{status === 'pending' ? 'অনুমোদনের জন্য কিছু নেই 🎉' : 'কিছু পাওয়া যায়নি'}</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((l) => (
            <li key={l.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3 sm:flex-row sm:items-center" data-testid="admin-listing-row">
              <button type="button" onClick={() => setView(l)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                {l.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={l.image} alt="" className="h-14 w-20 shrink-0 rounded-xl object-cover" />
                ) : (
                  <span className={`flex h-14 w-20 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-2xl ${cfg.tone}`}>{catEmoji(l)}</span>
                )}
                <span className="min-w-0">
                  <span className="block truncate font-bold text-ink">{l.title}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-soft">
                    <span className={`rounded-full px-2 py-0.5 font-bold ${CHIP[l.status]}`}>{STATUS.find((s) => s.key === l.status)?.label}</span>
                    {l.extra?.side && <span className="font-bold text-ink">{String(l.extra.side)}</span>}
                    {isDone(l) && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-500">✓ {cfg.done?.label}</span>}
                    <span>{l.category}</span>
                    <span>📍 {l.area_label}</span>
                    <span>{l.by_admin ? 'এডমিন' : `সদস্য #${l.member_id ?? '—'}`}</span>
                    <span>{timeAgoBn(l.created_at)}</span>
                  </span>
                </span>
              </button>
              <div className="flex shrink-0 flex-wrap gap-1.5">
                {l.status !== 'approved' && (
                  <button disabled={busy === l.id} onClick={() => act(l, { status: 'approved' })} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50" data-testid="admin-listing-approve">
                    ✓ অনুমোদন
                  </button>
                )}
                {l.status !== 'rejected' && (
                  <button disabled={busy === l.id} onClick={() => act(l, { status: 'rejected' })} className="rounded-lg bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-500 disabled:opacity-50">
                    বাতিল
                  </button>
                )}
                {cfg.done && l.status === 'approved' && (
                  <button disabled={busy === l.id} onClick={() => finish(l)} className="rounded-lg border border-line px-3 py-1.5 text-xs font-bold text-ink disabled:opacity-50" data-testid="admin-listing-done">
                    {isDone(l) ? cfg.done.undo : `✓ ${cfg.done.label}`}
                  </button>
                )}
                <button onClick={() => setEditing(l)} className="rounded-lg border border-line px-3 py-1.5 text-xs font-bold text-ink">
                  সম্পাদনা
                </button>
                <button disabled={busy === l.id} onClick={() => act(l, 'delete')} className="rounded-lg px-3 py-1.5 text-xs font-bold text-red-500 hover:bg-red-500/10 disabled:opacity-50">
                  মুছুন
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {next && (
        <div className="flex justify-center">
          <button onClick={more} className="min-h-11 rounded-xl border border-line px-6 text-sm font-bold text-ink hover:bg-overlay">
            আরও দেখুন
          </button>
        </div>
      )}

      {editing && (
        <ListingForm
          kind={kind}
          admin
          initial={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(l) => {
            setEditing(null);
            if (editing === 'new') {
              if (status === 'approved' || status === 'all') setRows((c) => [l, ...(c ?? [])]);
              else setMsg('');
            } else setRows((c) => (c ?? []).map((x) => (x.id === l.id ? l : x)));
          }}
        />
      )}
      {view && <ListingDetail l={view} onClose={() => setView(null)} />}
    </div>
  );
}
