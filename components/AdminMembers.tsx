'use client';

import { ListSkeleton } from '@/components/Skeleton';
import { useCallback, useEffect, useMemo, useState } from 'react';
import ChatWindow from './ChatWindow';
import { useConfirm } from '@/components/ConfirmProvider';
import { IconX } from './icons';
import { bnNum, timeAgoBn } from '@/lib/time';

interface AdminMember {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  account_status: 'verified' | 'unverified';
  access: 'active' | 'pending' | 'held' | 'banned';
  hold_until: string | null;
  status_note: string;
  avatar_url: string | null;
  points: number;
  is_visible: boolean;
  created_at: string;
  last_active_at: string | null;
  home_breadcrumb: string;
  current_breadcrumb: string;
}

type Filter = 'all' | 'pending' | 'active' | 'held' | 'banned';

const ACCESS_META: Record<AdminMember['access'], { label: string; cls: string }> = {
  active: { label: 'সক্রিয়', cls: 'bg-emerald-500/15 text-emerald-300' },
  pending: { label: 'অনুমোদনের অপেক্ষায়', cls: 'bg-amber-500/15 text-amber-300' },
  held: { label: 'স্থগিত', cls: 'bg-orange-500/15 text-orange-300' },
  banned: { label: 'ব্যান', cls: 'bg-red-500/15 text-red-300' },
};

const HOLDS = [
  { days: 1, label: '১ দিন' },
  { days: 2, label: '২ দিন' },
  { days: 3, label: '৩ দিন' },
  { days: 7, label: '৭ দিন' },
  { days: 30, label: '১ মাস' },
];

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Admin "সদস্য": a list of every member — joined date, verified or not,
 * account state — with approve / hold (1, 2, 3, 7 days, 1 month) / ban /
 * reactivate and a live chat with each member. Phone numbers only here.
 */
export default function AdminMembers() {
  const ask = useConfirm();
  const [members, setMembers] = useState<AdminMember[] | null>(null);
  const [unread, setUnread] = useState<Record<number, number>>({});
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [chat, setChat] = useState<AdminMember | null>(null);
  const [holdFor, setHoldFor] = useState<number | null>(null);
  const [approval, setApproval] = useState<boolean | null>(null);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      const [res, th] = await Promise.all([fetch('/api/members', { cache: 'no-store' }), fetch('/api/admin/messages', { cache: 'no-store' })]);
      const data = await res.json();
      setMembers(Array.isArray(data) ? data : []);
      const threads = await th.json().catch(() => []);
      if (Array.isArray(threads)) setUnread(Object.fromEntries(threads.map((t: { member_id: number; unread: number }) => [t.member_id, t.unread])));
    } catch {
      setMembers([]);
    }
  }, []);

  useEffect(() => {
    load();
    fetch('/api/admin/members-settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setApproval(!!d.approval_required))
      .catch(() => {});
  }, [load]);

  async function act(m: AdminMember, action: 'approve' | 'hold' | 'unhold' | 'ban' | 'unban', days?: number) {
    if (action === 'ban' && !(await ask({ message: `"${m.name}" ব্যান হবে — আর সদস্য হিসেবে কিছু করতে পারবেন না।` }))) return;
    setHoldFor(null);
    setMsg('');
    const res = await fetch(`/api/admin/members/${m.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, days }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) setMsg(d.error || 'পরিবর্তন করা যায়নি');
    load();
  }

  async function remove(m: AdminMember) {
    if (!(await ask({ message: `"${m.name}" স্থায়ীভাবে মুছে যাবে — তার বার্তা, ভোট ও লাইকও মুছবে। রিপোর্টগুলো সাইটে থেকে যাবে। আর ফেরানো যাবে না।` }))) return;
    setMsg('');
    const res = await fetch(`/api/admin/members/${m.id}`, { method: 'DELETE' });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) setMsg(d.error || 'মোছা যায়নি');
    if (chat?.id === m.id) setChat(null);
    load();
  }

  async function toggleApproval() {
    const next = !approval;
    const res = await fetch('/api/admin/members-settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approval_required: next }),
    });
    if (res.ok) setApproval(next);
  }

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: 0, pending: 0, active: 0, held: 0, banned: 0 };
    for (const m of members ?? []) {
      c.all++;
      c[m.access]++;
    }
    return c;
  }, [members]);

  const shown = (members ?? []).filter((m) => {
    if (filter !== 'all' && m.access !== filter) return false;
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return [m.name, m.phone, m.email].some((v) => v && v.toLowerCase().includes(s));
  });


  const pill = 'inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-bold transition';
  const item = 'block w-full rounded-lg px-2.5 py-2 text-left text-sm transition hover:bg-overlay';

  /* One main action + chat + "⋯" (hold periods, ban, delete) — stays on one line. */
  const actions = (m: AdminMember) => (
    <div className="relative flex items-center justify-end gap-1.5">
      {m.access === 'pending' && (
        <button onClick={() => act(m, 'approve')} className={`${pill} bg-emerald-600 text-white hover:bg-emerald-500`}>
          ✓ অনুমোদন
        </button>
      )}
      {m.access === 'held' && (
        <button onClick={() => act(m, 'unhold')} className={`${pill} bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/25`}>
          স্থগিত তুলুন
        </button>
      )}
      {m.access === 'banned' && (
        <button onClick={() => act(m, 'unban')} className={`${pill} bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/25`}>
          ব্যান তুলুন
        </button>
      )}
      <button onClick={() => setChat(m)} className={`${pill} relative bg-brand/15 text-brand ring-1 ring-inset ring-brand/25 hover:bg-brand/25`}>
        💬 বার্তা
        {!!unread[m.id] && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-red-500 px-1.5 text-[10px] text-white">{bnNum(unread[m.id])}</span>}
      </button>
      <button
        onClick={() => setHoldFor(holdFor === m.id ? null : m.id)}
        aria-expanded={holdFor === m.id}
        aria-label="আরও কাজ"
        title="আরও কাজ"
        className={`${pill} w-8 justify-center bg-overlay text-ink ring-1 ring-inset ring-line hover:bg-overlay-strong`}
      >
        ⋯
      </button>
      {holdFor === m.id && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setHoldFor(null)} aria-hidden />
          <div className="absolute right-0 top-full z-20 mt-1 w-48 rounded-xl border border-line bg-surface p-1.5 text-ink shadow-xl" role="menu">
            {m.access === 'active' && (
              <>
                <p className="px-2.5 pb-1 pt-1 text-[11px] font-semibold text-ink-soft">স্থগিত করুন</p>
                <div className="grid grid-cols-3 gap-1 px-1 pb-1.5">
                  {HOLDS.map((h) => (
                    <button key={h.days} onClick={() => act(m, 'hold', h.days)} className="rounded-lg bg-orange-500/10 py-1.5 text-xs font-bold text-orange-300 hover:bg-orange-500/20" role="menuitem">
                      {h.label}
                    </button>
                  ))}
                </div>
                <div className="my-1 border-t border-line" />
              </>
            )}
            {m.access !== 'banned' && (
              <button onClick={() => act(m, 'ban')} className={`${item} font-semibold text-red-300`} role="menuitem">
                ⛔ ব্যান করুন
              </button>
            )}
            <button onClick={() => { setHoldFor(null); remove(m); }} className={`${item} font-semibold text-red-300`} role="menuitem">
              🗑 সদস্য মুছুন
            </button>
          </div>
        </>
      )}
    </div>
  );

  const status = (m: AdminMember) => (
    <div>
      <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ${ACCESS_META[m.access].cls}`}>{ACCESS_META[m.access].label}</span>
      {m.access === 'held' && m.hold_until && <p className="mt-1 text-[11px] text-ink-soft">{fmtDate(m.hold_until)} পর্যন্ত</p>}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* approval switch */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-ink">নতুন সদস্যের জন্য অ্যাডমিনের অনুমোদন লাগবে</p>
          <p className="text-xs text-ink-soft">চালু থাকলে নিবন্ধনের পর অ্যাকাউন্ট “অনুমোদনের অপেক্ষায়” থাকে; অনুমোদন দিলেই সদস্যের সব কাজ করতে পারবে।</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={!!approval}
          disabled={approval === null}
          onClick={toggleApproval}
          className={`relative h-7 w-12 shrink-0 rounded-full transition ${approval ? 'bg-emerald-500' : 'bg-overlay-strong'}`}
        >
          <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${approval ? 'left-6' : 'left-1'}`} />
        </button>
      </div>

      {/* filters + search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist">
          {(
            [
              ['all', 'সব'],
              ['pending', 'অপেক্ষায়'],
              ['active', 'সক্রিয়'],
              ['held', 'স্থগিত'],
              ['banned', 'ব্যান'],
            ] as [Filter, string][]
          ).map(([k, l]) => (
            <button
              key={k}
              role="tab"
              aria-selected={filter === k}
              onClick={() => setFilter(k)}
              className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold transition ${filter === k ? 'btn-gradient text-white' : 'bg-surface text-ink-soft ring-1 ring-inset ring-line'}`}
            >
              {l} ({bnNum(counts[k])})
            </button>
          ))}
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="নাম, ফোন বা ইমেইল খুঁজুন…"
          className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brand lg:ml-auto lg:w-72"
        />
      </div>

      {msg && <p className="rounded-xl bg-red-500/10 px-3.5 py-2.5 text-sm font-semibold text-red-300">{msg}</p>}

      {members === null ? (
        <ListSkeleton rows={4} />
      ) : shown.length === 0 ? (
        <p className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-ink-soft">এই তালিকায় কোনো সদস্য নেই।</p>
      ) : (
        <>
          {/* desktop: table */}
          <div className="hidden overflow-visible rounded-2xl border border-line bg-surface lg:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs text-ink-soft">
                <tr>
                  <th className="px-4 py-3 font-semibold">সদস্য</th>
                  <th className="px-4 py-3 font-semibold">যোগাযোগ</th>
                  <th className="px-4 py-3 font-semibold">যোগদান</th>
                  <th className="px-4 py-3 font-semibold">যাচাই</th>
                  <th className="px-4 py-3 font-semibold">অবস্থা</th>
                  <th className="px-4 py-3 text-right font-semibold">কাজ</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((m) => (
                  <tr key={m.id} className="border-b border-line last:border-0 hover:bg-overlay/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {m.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={m.avatar_url} alt="" className="h-9 w-9 rounded-full object-cover" />
                        ) : (
                          <span className="flex h-9 w-9 items-center justify-center rounded-full btn-gradient text-sm font-bold text-white">{m.name.charAt(0)}</span>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-bold text-ink">{m.name}</p>
                          <p className="truncate text-xs text-ink-soft">{m.current_breadcrumb || m.home_breadcrumb || 'এলাকা দেওয়া নেই'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-soft">
                      <p dir="ltr" className="text-left">{m.phone || '—'}</p>
                      {m.email && <p className="truncate">{m.email}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-soft">
                      <p className="whitespace-nowrap text-ink">{fmtDate(m.created_at)}</p>
                      <p className="whitespace-nowrap">{timeAgoBn(m.created_at)}</p>
                    </td>
                    <td className="px-4 py-3">
                      {m.account_status === 'verified' ? (
                        <span className="inline-block whitespace-nowrap rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300">✓ ভেরিফাইড</span>
                      ) : (
                        <span className="inline-block whitespace-nowrap rounded-full bg-overlay-strong px-2.5 py-1 text-[11px] font-bold text-ink-soft">আনভেরিফাইড</span>
                      )}
                    </td>
                    <td className="px-4 py-3">{status(m)}</td>
                    <td className="px-4 py-3">{actions(m)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* phones: cards */}
          <div className="space-y-2 lg:hidden">
            {shown.map((m) => (
              <div key={m.id} className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full btn-gradient text-sm font-bold text-white">{m.name.charAt(0)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-ink">{m.name}</p>
                    <p className="text-xs text-ink-soft" dir="ltr">{m.phone || m.email || '—'}</p>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      যোগদান {fmtDate(m.created_at)} · {m.account_status === 'verified' ? '✓ ভেরিফাইড' : 'আনভেরিফাইড'}
                    </p>
                  </div>
                  {status(m)}
                </div>
                <div className="mt-3 border-t border-line pt-3">{actions(m)}</div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* chat drawer */}
      {chat && (
        <div className="fixed inset-0 z-[70] flex justify-end bg-black/50" onClick={() => setChat(null)} role="dialog" aria-modal="true" aria-label={`${chat.name}-এর সাথে বার্তা`}>
          <div className="flex h-full w-full max-w-md flex-col gap-3 bg-cream p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full btn-gradient font-bold text-white">{chat.name.charAt(0)}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-ink">{chat.name}</p>
                <p className="text-xs text-ink-soft">{ACCESS_META[chat.access].label}</p>
              </div>
              <button onClick={() => setChat(null)} aria-label="বন্ধ করুন" className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-ink">
                <IconX className="h-5 w-5" />
              </button>
            </div>
            <ChatWindow as="admin" memberId={chat.id} height="flex-1 min-h-0" onSent={load} />
          </div>
        </div>
      )}
    </div>
  );
}
