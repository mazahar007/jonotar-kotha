'use client';

import { ListSkeleton } from '@/components/Skeleton';
import { useCallback, useEffect, useState } from 'react';
import DistrictPicker, { type DistrictValue } from './DistrictPicker';
import { useConfirm } from '@/components/ConfirmProvider';
import { BTN_CANCEL, BTN_DELETE, BTN_EDIT } from './adminStyles';
import { SERVICE_CATEGORIES, type Service, type ServiceCategory } from '@/lib/service-types';
import { bnNum } from '@/lib/time';
import Select from './Select';

const inputCls = 'w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-brand';
const labelCls = 'mb-1.5 block text-xs font-semibold text-ink-soft';

type Form = { category: ServiceCategory; name: string; phone: string; address: string; area: DistrictValue; national: boolean; is_24h: boolean; sort_order: number };
const EMPTY: Form = { category: 'hospital', name: '', phone: '', address: '', area: { division_id: 8, district_id: 1 }, national: false, is_24h: false, sort_order: 100 };

async function call(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error || 'কাজটি করা যায়নি');
  return d;
}

/** Admin "সেবা ডিরেক্টরি": hospital / police / fire / ambulance numbers per district. */
export default function AdminServices() {
  const ask = useConfirm();
  const [filter, setFilter] = useState<DistrictValue>({ division_id: null, district_id: null });
  const [rows, setRows] = useState<Service[] | null>(null);
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setRows(null);
    const q = filter.district_id ? `?district_id=${filter.district_id}` : filter.division_id ? `?division_id=${filter.division_id}` : '';
    const d = await fetch(`/api/services${q}${q ? '&' : '?'}fresh=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()).catch(() => []);
    setRows(Array.isArray(d) ? d : []);
  }, [filter.district_id, filter.division_id]);
  useEffect(() => {
    load();
  }, [load]);

  function openNew() {
    setForm({ ...EMPTY, area: filter.district_id ? filter : EMPTY.area });
    setEditing('new');
    setMsg(null);
  }
  function openEdit(s: Service) {
    setForm({
      category: s.category,
      name: s.name,
      phone: s.phone,
      address: s.address,
      area: { division_id: s.division_id, district_id: s.district_id },
      national: s.district_id == null,
      is_24h: s.is_24h,
      sort_order: s.sort_order,
    });
    setEditing(s.id);
    setMsg(null);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const body = {
      category: form.category,
      name: form.name,
      phone: form.phone,
      address: form.address,
      division_id: form.national ? null : form.area.division_id,
      district_id: form.national ? null : form.area.district_id,
      is_24h: form.is_24h,
      sort_order: form.sort_order,
    };
    if (!form.national && !form.area.district_id) {
      setMsg({ ok: false, text: 'জেলা বেছে নিন, অথবা “সব জেলায় দেখাবে” টিক দিন' });
      setBusy(false);
      return;
    }
    try {
      if (editing === 'new') await call('/api/services', 'POST', body);
      else await call(`/api/services/${editing}`, 'PATCH', body);
      setEditing(null);
      load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'সংরক্ষণ করা যায়নি' });
    } finally {
      setBusy(false);
    }
  }

  async function remove(s: Service) {
    if (!(await ask({ message: `"${s.name}" সেবা ডিরেক্টরি থেকে মুছে যাবে।` }))) return;
    try {
      await call(`/api/services/${s.id}`, 'DELETE');
      load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'মোছা যায়নি');
    }
  }

  const formBox = (
    <form onSubmit={save} className="space-y-4 rounded-3xl border border-brand/40 bg-surface p-5">
      <p className="font-bold text-ink">{editing === 'new' ? 'নতুন সেবা যোগ করুন' : 'সেবা এডিট করুন'}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={labelCls}>ধরন</span>
          <Select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ServiceCategory })}>
            {SERVICE_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.emoji} {c.label}
              </option>
            ))}
          </Select>
        </label>
        <label className="block">
          <span className={labelCls}>ফোন নম্বর *</span>
          <input className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="যেমন: 01713-xxxxxx" inputMode="tel" required />
        </label>
        <label className="block sm:col-span-2">
          <span className={labelCls}>নাম *</span>
          <input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="যেমন: ময়মনসিংহ মেডিকেল কলেজ হাসপাতাল" maxLength={120} required />
        </label>
        <label className="block sm:col-span-2">
          <span className={labelCls}>ঠিকানা / এলাকা</span>
          <input className={inputCls} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="যেমন: চরপাড়া, ময়মনসিংহ" maxLength={200} />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm font-semibold text-ink">
        <input type="checkbox" checked={form.national} onChange={(e) => setForm({ ...form, national: e.target.checked })} className="h-4 w-4" />
        সব জেলায় দেখাবে (জাতীয় হটলাইন)
      </label>
      {!form.national && (
        <div>
          <span className={labelCls}>কোন জেলার সেবা</span>
          <DistrictPicker value={form.area} onChange={(v) => setForm({ ...form, area: v })} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-5">
        <label className="flex items-center gap-2 text-sm font-semibold text-ink">
          <input type="checkbox" checked={form.is_24h} onChange={(e) => setForm({ ...form, is_24h: e.target.checked })} className="h-4 w-4" />
          ২৪ ঘণ্টা খোলা
        </label>
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          ক্রম
          <input type="number" className={`${inputCls} !w-24`} value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} />
        </label>
      </div>
      {msg && <p className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${msg.ok ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>{msg.text}</p>}
      <div className="grid grid-cols-2 gap-3">
        <button type="submit" disabled={busy} className="min-h-11 rounded-xl btn-gradient text-sm font-bold text-white disabled:opacity-60">
          {busy ? 'অপেক্ষা করুন…' : 'সংরক্ষণ করুন'}
        </button>
        <button type="button" onClick={() => setEditing(null)} disabled={busy} className={`min-h-11 rounded-xl text-sm ${BTN_CANCEL}`}>
          বাতিল
        </button>
      </div>
    </form>
  );

  return (
    <div className="max-w-4xl space-y-4">
      <p className="rounded-2xl border border-line bg-surface p-4 text-sm leading-relaxed text-ink-soft">
        হোম পেজের “সেবা ডিরেক্টরি”-তে যা দেখাবে: ভিজিটর জেলা বেছে নিলে সেই জেলার সেবা আর সব জেলার জাতীয় হটলাইন দেখতে পান। নম্বর যাচাই করে দিন — ভুল নম্বর জরুরি সময়ে ক্ষতি করতে পারে।
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <span className={labelCls}>জেলা অনুযায়ী দেখুন</span>
          <DistrictPicker value={filter} onChange={setFilter} allLabel={{ division: 'সব বিভাগ', district: 'সব জেলা' }} />
        </div>
        {editing === null && (
          <button onClick={openNew} className="min-h-11 rounded-full btn-gradient px-5 text-sm font-bold text-white">
            + নতুন সেবা
          </button>
        )}
      </div>

      {editing === 'new' && formBox}

      {rows === null ? (
        <ListSkeleton rows={4} />
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-ink-soft">কোনো সেবা নেই।</p>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-ink-soft">মোট {bnNum(rows.length)}টি</p>
          {rows.map((s) =>
            editing === s.id ? (
              <div key={s.id}>{formBox}</div>
            ) : (
              <div key={s.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-overlay text-xl" aria-hidden>
                  {SERVICE_CATEGORIES.find((c) => c.key === s.category)?.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">{s.name}</p>
                  <p className="truncate text-xs text-ink-soft">
                    {bnNum(s.phone)} · {s.district_id ? s.district_name || 'জেলা' : 'সব জেলা'}
                    {s.address ? ` · ${s.address}` : ''}
                    {s.is_24h ? ' · ২৪ ঘণ্টা' : ''}
                  </p>
                </div>
                {s.id > 0 && (
                  <span className="flex gap-1.5">
                    <button onClick={() => openEdit(s)} className={BTN_EDIT}>
                      এডিট
                    </button>
                    <button onClick={() => remove(s)} className={BTN_DELETE}>
                      মুছুন
                    </button>
                  </span>
                )}
              </div>
            ),
          )}
        </div>
      )}
    </div>
  );
}
