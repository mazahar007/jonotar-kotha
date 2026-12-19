'use client';

import { ListSkeleton } from '@/components/Skeleton';
import { useCallback, useEffect, useState } from 'react';
import { useConfirm } from '@/components/ConfirmProvider';
import { BTN_CANCEL, BTN_DELETE, BTN_EDIT } from './adminStyles';
import { timeAgoBn } from '@/lib/time';
import Select from './Select';

interface Me {
  uid: number;
  username: string;
  name: string;
  role: 'owner' | 'admin';
  master: boolean;
}
interface AdminUser {
  id: number;
  username: string;
  name: string;
  role: 'owner' | 'admin';
  active: boolean;
  last_login_at: string | null;
  created_at: string;
}

const inputCls = 'w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-brand';
const labelCls = 'mb-1.5 block text-xs font-semibold text-ink-soft';
const ROLE_LABEL = { owner: 'প্রধান অ্যাডমিন', admin: 'অ্যাডমিন' } as const;

function Msg({ m }: { m: { ok: boolean; text: string } | null }) {
  if (!m) return null;
  return <p className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${m.ok ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>{m.text}</p>;
}

async function call(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error || 'কাজটি করা যায়নি');
  return d;
}

/**
 * Admin "অ্যাডমিন ইউজার": who can log in to the panel. Owners add, edit,
 * switch off and delete admins; everyone can change their own password.
 */
export default function AdminUsers() {
  const ask = useConfirm();
  const [me, setMe] = useState<Me | null>(null);
  const [rows, setRows] = useState<AdminUser[] | null>(null);
  const [loadErr, setLoadErr] = useState('');
  const [adding, setAdding] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoadErr('');
    try {
      const [m, list] = await Promise.all([call('/api/auth/me', 'GET'), call('/api/admin/users', 'GET')]);
      setMe(m);
      setRows(list);
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : 'লোড করা যায়নি');
      setRows([]);
      call('/api/auth/me', 'GET').then(setMe).catch(() => {});
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const isOwner = me?.role === 'owner';

  async function remove(u: AdminUser) {
    if (!(await ask({ message: `"${u.name || u.username}" অ্যাডমিন হিসেবে আর লগইন করতে পারবেন না।` }))) return;
    try {
      await call(`/api/admin/users/${u.id}`, 'DELETE');
      load();
    } catch (e) {
      alert(e instanceof Error ? e.message : 'মোছা যায়নি');
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      {/* Who am I */}
      {me && (
        <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-line bg-surface p-5">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl btn-gradient text-lg font-bold text-white">
            {(me.name || me.username).slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-ink">{me.name}</p>
            <p className="text-sm text-ink-soft">
              @{me.username} · {ROLE_LABEL[me.role]}
            </p>
          </div>
        </div>
      )}

      {me?.master && (
        <p className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm leading-relaxed text-amber-200">
          আপনি মূল অ্যাডমিন হিসেবে লগইন করেছেন (ইউজারনেম <b>admin</b>, পাসওয়ার্ড = Vercel-এর <b>ADMIN_PASSCODE</b>)। এটা সবসময় কাজ করবে, তাই কখনো লকড আউট
          হবেন না। এর পাসওয়ার্ড বদলাতে Vercel → Settings → Environment Variables-এ ADMIN_PASSCODE বদলে Redeploy করুন। নিচে নিজের নামে আলাদা অ্যাকাউন্টও বানিয়ে নিতে পারেন।
        </p>
      )}

      {me && !me.master && <ChangeOwnPassword />}

      {/* List */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold text-ink">অ্যাডমিনদের তালিকা</h2>
          {isOwner && !adding && (
            <button onClick={() => { setAdding(true); setEditId(null); }} className="ml-auto rounded-full btn-gradient px-4 py-2 text-sm font-bold text-white">
              + নতুন অ্যাডমিন
            </button>
          )}
        </div>

        {adding && <AddAdmin onDone={() => { setAdding(false); load(); }} onCancel={() => setAdding(false)} />}

        {loadErr && <Msg m={{ ok: false, text: loadErr }} />}

        <div className="rounded-2xl border border-line bg-surface p-3 text-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-overlay text-xs font-bold text-ink">🔑</span>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-ink">মূল অ্যাডমিন <span className="font-normal text-ink-soft">@admin</span></p>
              <p className="text-xs text-ink-soft">পাসওয়ার্ড: Vercel-এর ADMIN_PASSCODE · সবসময় সক্রিয়</p>
            </div>
          </div>
        </div>

        {rows === null ? (
          <ListSkeleton rows={4} />
        ) : (
          rows.map((u) =>
            editId === u.id ? (
              <EditAdmin key={u.id} u={u} self={me?.uid === u.id} onDone={() => { setEditId(null); load(); }} onCancel={() => setEditId(null)} />
            ) : (
              <div key={u.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-sm font-bold text-brand">
                  {(u.name || u.username).slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-ink">
                    {u.name} <span className="font-normal text-ink-soft">@{u.username}</span>
                    {me?.uid === u.id && <span className="ml-2 rounded-full bg-overlay px-2 py-0.5 text-[11px] font-semibold text-ink-soft">আপনি</span>}
                  </p>
                  <p className="text-xs text-ink-soft">
                    {ROLE_LABEL[u.role]} · {u.active ? <span className="text-emerald-300">সক্রিয়</span> : <span className="text-red-300">বন্ধ</span>} ·{' '}
                    {u.last_login_at ? `শেষ লগইন ${timeAgoBn(u.last_login_at)}` : 'এখনো লগইন করেননি'}
                  </p>
                </div>
                {(isOwner || me?.uid === u.id) && (
                  <button onClick={() => { setEditId(u.id); setAdding(false); }} className={BTN_EDIT}>
                    এডিট
                  </button>
                )}
                {isOwner && me?.uid !== u.id && (
                  <button onClick={() => remove(u)} className={BTN_DELETE}>
                    মুছুন
                  </button>
                )}
              </div>
            ),
          )
        )}
        {rows && rows.length === 0 && !loadErr && (
          <p className="rounded-2xl border border-dashed border-line p-5 text-center text-sm text-ink-soft">
            এখনো আলাদা কোনো অ্যাডমিন নেই। “+ নতুন অ্যাডমিন” দিয়ে যোগ করুন।
          </p>
        )}
      </div>
    </div>
  );
}

function AddAdmin({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [f, setF] = useState({ name: '', username: '', password: '', role: 'admin' as 'owner' | 'admin' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await call('/api/admin/users', 'POST', f);
      onDone();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'যোগ করা যায়নি' });
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4 rounded-3xl border border-brand/40 bg-surface p-5">
      <p className="font-bold text-ink">নতুন অ্যাডমিন যোগ করুন</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={labelCls}>নাম</span>
          <input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="যেমন: রহিম উদ্দিন" maxLength={80} />
        </label>
        <label className="block">
          <span className={labelCls}>ইউজারনেম *</span>
          <input
            className={inputCls}
            value={f.username}
            onChange={(e) => setF({ ...f, username: e.target.value.toLowerCase().replace(/\s/g, '') })}
            placeholder="যেমন: rahim"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
          <span className="mt-1 block text-[11px] text-ink-soft">ছোট হাতের ইংরেজি অক্ষর, সংখ্যা, . _ -</span>
        </label>
        <label className="block">
          <span className={labelCls}>পাসওয়ার্ড * (কমপক্ষে ৮ অক্ষর)</span>
          <input className={inputCls} type="text" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="new-password" required minLength={8} />
        </label>
        <label className="block">
          <span className={labelCls}>ক্ষমতা</span>
          <Select className={inputCls} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as 'owner' | 'admin' })}>
            <option value="admin">অ্যাডমিন — সব কাজ, কিন্তু অ্যাডমিন যোগ/মোছা নয়</option>
            <option value="owner">প্রধান অ্যাডমিন — অ্যাডমিন যোগ/মোছাও পারবেন</option>
          </Select>
        </label>
      </div>
      <Msg m={msg} />
      <div className="grid grid-cols-2 gap-3">
        <button type="submit" disabled={busy} className="min-h-11 rounded-xl btn-gradient text-sm font-bold text-white disabled:opacity-60">
          {busy ? 'অপেক্ষা করুন…' : 'যোগ করুন'}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className={`min-h-11 rounded-xl text-sm ${BTN_CANCEL}`}>
          বাতিল
        </button>
      </div>
    </form>
  );
}

function EditAdmin({ u, self, onDone, onCancel }: { u: AdminUser; self: boolean; onDone: () => void; onCancel: () => void }) {
  const [f, setF] = useState({ name: u.name, role: u.role, active: u.active, password: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const body: Record<string, unknown> = { name: f.name };
    if (!self) {
      body.role = f.role;
      body.active = f.active;
      if (f.password) body.password = f.password;
    }
    try {
      await call(`/api/admin/users/${u.id}`, 'PATCH', body);
      onDone();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'সংরক্ষণ করা যায়নি' });
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4 rounded-3xl border border-brand/40 bg-surface p-5">
      <p className="font-bold text-ink">
        এডিট: {u.name} <span className="font-normal text-ink-soft">@{u.username}</span>
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={labelCls}>নাম</span>
          <input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} />
        </label>
        {!self && (
          <>
            <label className="block">
              <span className={labelCls}>ক্ষমতা</span>
              <Select className={inputCls} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as 'owner' | 'admin' })}>
                <option value="admin">অ্যাডমিন</option>
                <option value="owner">প্রধান অ্যাডমিন</option>
              </Select>
            </label>
            <label className="block">
              <span className={labelCls}>নতুন পাসওয়ার্ড (বদলাতে চাইলে)</span>
              <input className={inputCls} type="text" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} placeholder="খালি রাখলে আগেরটাই থাকবে" autoComplete="new-password" />
            </label>
            <label className="flex items-center gap-2 self-end pb-2.5 text-sm font-semibold text-ink">
              <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} className="h-4 w-4" />
              সক্রিয় (বন্ধ করলে আর লগইন করতে পারবেন না)
            </label>
          </>
        )}
      </div>
      {self && <p className="text-xs text-ink-soft">নিজের পাসওয়ার্ড উপরের “আমার পাসওয়ার্ড বদলান” অংশ থেকে বদলান।</p>}
      <Msg m={msg} />
      <div className="grid grid-cols-2 gap-3">
        <button type="submit" disabled={busy} className="min-h-11 rounded-xl btn-gradient text-sm font-bold text-white disabled:opacity-60">
          {busy ? 'অপেক্ষা করুন…' : 'সংরক্ষণ করুন'}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className={`min-h-11 rounded-xl text-sm ${BTN_CANCEL}`}>
          বাতিল
        </button>
      </div>
    </form>
  );
}

function ChangeOwnPassword() {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (f.next !== f.again) {
      setMsg({ ok: false, text: 'নতুন পাসওয়ার্ড দুইবার একই হয়নি' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await call('/api/auth/password', 'POST', { current: f.current, next: f.next });
      setF({ current: '', next: '', again: '' });
      setMsg({ ok: true, text: 'পাসওয়ার্ড বদলানো হয়েছে ✓ (অন্য ডিভাইস থেকে লগআউট হয়ে যাবে)' });
      setOpen(false);
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'বদলানো যায়নি' });
    } finally {
      setBusy(false);
    }
  }

  if (!open)
    return (
      <div className="space-y-3">
        <button onClick={() => { setOpen(true); setMsg(null); }} className="rounded-full border border-brand/40 px-4 py-2 text-sm font-bold text-brand transition hover:bg-brand/10">
          🔒 আমার পাসওয়ার্ড বদলান
        </button>
        <Msg m={msg} />
      </div>
    );

  return (
    <form onSubmit={save} className="space-y-4 rounded-3xl border border-line bg-surface p-5">
      <p className="font-bold text-ink">আমার পাসওয়ার্ড বদলান</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className={labelCls}>বর্তমান পাসওয়ার্ড</span>
          <input className={inputCls} type="password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} autoComplete="current-password" required />
        </label>
        <label className="block">
          <span className={labelCls}>নতুন পাসওয়ার্ড (৮+ অক্ষর)</span>
          <input className={inputCls} type="password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} autoComplete="new-password" required minLength={8} />
        </label>
        <label className="block">
          <span className={labelCls}>নতুন পাসওয়ার্ড আবার</span>
          <input className={inputCls} type="password" value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} autoComplete="new-password" required minLength={8} />
        </label>
      </div>
      <Msg m={msg} />
      <div className="grid grid-cols-2 gap-3">
        <button type="submit" disabled={busy} className="min-h-11 rounded-xl btn-gradient text-sm font-bold text-white disabled:opacity-60">
          {busy ? 'অপেক্ষা করুন…' : 'সংরক্ষণ করুন'}
        </button>
        <button type="button" onClick={() => { setOpen(false); setMsg(null); }} disabled={busy} className={`min-h-11 rounded-xl text-sm ${BTN_CANCEL}`}>
          বাতিল
        </button>
      </div>
    </form>
  );
}
