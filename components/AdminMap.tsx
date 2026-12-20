'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import AreaFilter, { NO_AREA, type AreaValue } from './listings/AreaFilter';
import Pager from './Pager';
import { useConfirm } from './ConfirmProvider';
import { BTN_DELETE, BTN_EDIT } from './adminStyles';
import type { MapPickerHandle } from './MapPicker';
import { MAP_KINDS, kindInfo } from '@/lib/map-kinds';
import { bnNum, timeAgoBn } from '@/lib/time';
import type { MapIncident } from '@/lib/types';

const MapPicker = dynamic(() => import('./MapPicker'), { ssr: false, loading: () => <div className="flex h-full items-center justify-center text-sm text-ink-soft">ম্যাপ লোড হচ্ছে…</div> });

const PER = 20;
const inputCls = 'min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand';
const STATUS: Record<string, [string, string]> = {
  approved: ['প্রকাশিত', 'bg-emerald-500/15 text-emerald-600'],
  pending: ['অনুমোদনের অপেক্ষায়', 'bg-amber-500/15 text-amber-600'],
  hidden: ['লুকানো', 'bg-overlay-strong text-ink-soft'],
};
const SOURCE: Record<string, string> = { seed: 'নমুনা', admin: 'এডমিন', member: 'সদস্য', report: 'রিপোর্ট' };

interface Form {
  id: number | null;
  kind: string;
  label: string;
  description: string;
  lat: number | null;
  lng: number | null;
  area: AreaValue;
  expires: string;
  status: 'approved' | 'hidden';
}
const blank = (kind = 'shelter', area: AreaValue = NO_AREA): Form => ({ id: null, kind, label: '', description: '', lat: null, lng: null, area, expires: '', status: 'approved' });

/** Admin → লাইভ ম্যাপ: click the map to put a pin, fill the details, save. Every pin (even the 5 samples) can be edited, hidden or deleted. */
export default function AdminMap() {
  const ask = useConfirm();
  const [form, setForm] = useState<Form>(blank());
  const [pins, setPins] = useState<MapIncident[]>([]);
  const [rows, setRows] = useState<MapIncident[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [kind, setKind] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [find, setFind] = useState('');
  const [found, setFound] = useState<{ name: string; lat: number; lng: number }[] | null>(null);
  const handle = useRef<MapPickerHandle | null>(null);
  const formTop = useRef<HTMLDivElement | null>(null);

  // pins for the map (newest 100, any status) and the paged list below it
  useEffect(() => {
    fetch(`/api/map-incidents?all=1&limit=100&fresh=${Date.now()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setPins(d?.rows ?? []))
      .catch(() => {});
  }, [tick]);
  useEffect(() => {
    let live = true;
    setRows(null);
    const u = new URLSearchParams({ all: '1', limit: String(PER), offset: String((page - 1) * PER), fresh: String(Date.now()) });
    if (kind) u.set('kind', kind);
    if (status) u.set('status', status);
    if (q.trim()) u.set('q', q.trim());
    const t = setTimeout(
      () =>
        fetch(`/api/map-incidents?${u}`)
          .then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => ({})) }))
          .then(({ ok, d }) => {
            if (!live) return;
            if (!ok) return setMsg({ ok: false, text: d?.error || 'তালিকা আনা যায়নি' }), setRows([]);
            setRows(d.rows ?? []);
            setTotal(d.total ?? 0);
          })
          .catch(() => live && setRows([])),
      q ? 300 : 0
    );
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [kind, status, q, page, tick]);
  useEffect(() => setPage(1), [kind, status, q]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const color = kindInfo(form.kind).color;

  async function search() {
    if (!find.trim()) return;
    setFound(null);
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=bd&limit=6&accept-language=bn&q=${encodeURIComponent(find.trim())}`);
      const d = (await r.json()) as { display_name: string; lat: string; lon: string }[];
      setFound(d.map((x) => ({ name: x.display_name, lat: Number(x.lat), lng: Number(x.lon) })));
    } catch {
      setFound([]);
    }
  }

  function edit(m: MapIncident) {
    setForm({
      id: m.id,
      kind: m.kind,
      label: m.label,
      description: m.description ?? '',
      lat: m.lat,
      lng: m.lng,
      area: { division: m.division_id ?? null, district: m.district_id ?? null, upazila: m.upazila_id ?? null, union: m.union_id ?? null },
      expires: m.expires_at ? m.expires_at.slice(0, 10) : '',
      status: m.status === 'hidden' ? 'hidden' : 'approved',
    });
    setMsg(null);
    handle.current?.flyTo(m.lat, m.lng, 17);
    formTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function save() {
    if (form.lat == null || form.lng == null) return setMsg({ ok: false, text: 'আগে ম্যাপে ক্লিক করে জায়গাটা বাছুন' });
    setBusy(true);
    setMsg(null);
    const body = {
      kind: form.kind,
      label: form.label,
      description: form.description,
      lat: form.lat,
      lng: form.lng,
      status: form.status,
      expires_at: form.expires || null,
      division_id: form.area.division,
      district_id: form.area.district,
      upazila_id: form.area.upazila,
      union_id: form.area.union,
    };
    const res = await fetch(form.id ? `/api/map-incidents/${form.id}` : '/api/map-incidents', { method: form.id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok) return setMsg({ ok: false, text: d?.error || 'সংরক্ষণ হয়নি' });
    setMsg({ ok: true, text: form.id ? '✅ পিন বদলানো হয়েছে' : '✅ পিন ম্যাপে যোগ হয়েছে — সাইটের ম্যাপে এক মিনিটের মধ্যে দেখাবে' });
    setForm(blank(form.kind, form.area));
    setTick((n) => n + 1);
  }

  async function toggle(m: MapIncident) {
    const next = m.status === 'hidden' ? 'approved' : 'hidden';
    const res = await fetch(`/api/map-incidents/${m.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: next }) }).catch(() => null);
    if (res?.ok) setTick((n) => n + 1);
    else setMsg({ ok: false, text: 'অবস্থা বদলানো যায়নি' });
  }
  async function remove(m: MapIncident) {
    if (!(await ask({ message: `“${m.label}” ম্যাপ থেকে মুছে যাবে।` }))) return;
    const res = await fetch(`/api/map-incidents/${m.id}`, { method: 'DELETE' }).catch(() => null);
    if (res?.ok) {
      if (form.id === m.id) setForm(blank(form.kind, form.area));
      setTick((n) => n + 1);
    } else setMsg({ ok: false, text: 'মোছা যায়নি' });
  }

  const pages = Math.max(1, Math.ceil(total / PER));
  return (
    <div className="space-y-5" data-testid="admin-map">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* the map */}
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <input value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} placeholder="জায়গার নাম লিখে খুঁজুন (যেমন: ময়মনসিংহ মেডিকেল)" className={`${inputCls} min-w-0 flex-1`} data-testid="map-find" />
            <button type="button" onClick={search} className="min-h-11 rounded-xl bg-overlay-strong px-4 text-sm font-bold text-ink">
              খুঁজুন
            </button>
            <button type="button" onClick={() => handle.current?.locate()} className="min-h-11 rounded-xl bg-overlay-strong px-4 text-sm font-bold text-ink">
              📍 আমার অবস্থান
            </button>
          </div>
          {found && (
            <ul className="max-h-40 divide-y divide-line overflow-y-auto rounded-xl border border-line bg-surface">
              {found.map((f, i) => (
                <li key={i}>
                  <button type="button" onClick={() => (handle.current?.flyTo(f.lat, f.lng, 17), set('lat', f.lat), set('lng', f.lng), setFound(null))} className="block w-full px-3 py-2 text-left text-sm text-ink hover:bg-overlay">
                    {f.name}
                  </button>
                </li>
              ))}
              {!found.length && <li className="px-3 py-2 text-sm text-ink-soft">কিছু পাওয়া যায়নি — অন্যভাবে লিখুন বা ম্যাপে সরাসরি ক্লিক করুন</li>}
            </ul>
          )}
          <div className="relative isolate h-[420px] overflow-hidden rounded-2xl border border-line sm:h-[520px]">
            <MapPicker
              pins={pins}
              picked={form.lat != null && form.lng != null ? { lat: form.lat, lng: form.lng } : null}
              pickedColor={color}
              onPick={(lat, lng) => (set('lat', lat), set('lng', lng))}
              onEdit={edit}
              onLocateError={(t) => setMsg({ ok: false, text: t })}
              handleRef={handle}
            />
          </div>
          <p className="text-xs text-ink-soft">👆 ম্যাপে যেখানে ক্লিক করবেন সেখানে পিন বসবে। আগের পিনে ক্লিক করলে সেটা এডিট করা যাবে।</p>
        </div>

        {/* the form */}
        <div ref={formTop} className="scroll-mt-24 space-y-3 rounded-2xl border border-line bg-surface p-4">
          <h3 className="font-extrabold text-ink">{form.id ? `✏️ পিন এডিট (#${bnNum(form.id)})` : '📍 নতুন পিন'}</h3>
          <div>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">ধরন</span>
            <div className="flex flex-wrap gap-1.5" role="radiogroup">
              {MAP_KINDS.map((k) => (
                <button key={k.key} type="button" role="radio" aria-checked={form.kind === k.key} onClick={() => set('kind', k.key)} className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold ring-1 ring-inset transition ${form.kind === k.key ? 'text-white ring-transparent' : 'bg-surface text-ink-soft ring-line'}`} style={form.kind === k.key ? { background: k.color } : undefined} data-testid={`map-kind-${k.key}`}>
                  <span aria-hidden>{k.emoji}</span> {k.label}
                </button>
              ))}
            </div>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink-soft">নাম / শিরোনাম *</span>
            <input value={form.label} onChange={(e) => set('label', e.target.value)} maxLength={120} placeholder="যেমন: চরপাড়া বাইপাস মোড়ে নিরাপদ আশ্রয়" className={inputCls} data-testid="map-label" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink-soft">বিবরণ (ঐচ্ছিক)</span>
            <textarea value={form.description} onChange={(e) => set('description', e.target.value)} rows={3} maxLength={500} placeholder="কী আছে, কখন খোলা, কী করতে হবে — ফোন নম্বর নয়" className={`${inputCls} py-2`} />
          </label>
          <div>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">এলাকা (বিভাগ → জেলা → উপজেলা → ইউনিয়ন)</span>
            <AreaFilter value={form.area} onChange={(a) => set('area', a)} depth="union" compact allLabel="বাছুন —" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-soft">মেয়াদ (ঐচ্ছিক)</span>
              <input type="date" value={form.expires} onChange={(e) => set('expires', e.target.value)} className={inputCls} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-soft">অবস্থা</span>
              <select value={form.status} onChange={(e) => set('status', e.target.value as Form['status'])} className={inputCls}>
                <option value="approved">প্রকাশিত</option>
                <option value="hidden">লুকানো</option>
              </select>
            </label>
          </div>
          <p className="text-xs text-ink-soft">
            {form.lat != null && form.lng != null ? `📍 বাছা জায়গা: ${form.lat.toFixed(5)}, ${form.lng.toFixed(5)}` : '📍 এখনো ম্যাপে জায়গা বাছা হয়নি'}
            {!form.id && kindInfo(form.kind).days ? ` · মেয়াদ না দিলে ${bnNum(kindInfo(form.kind).days!)} দিন পর নিজে থেকে সরে যাবে` : ''}
          </p>
          {msg && <p className={`rounded-xl px-3 py-2 text-sm font-semibold ${msg.ok ? 'bg-emerald-500/12 text-emerald-600' : 'bg-red-500/10 text-red-500'}`}>{msg.text}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={save} disabled={busy} className="btn-gradient min-h-11 flex-1 rounded-xl text-sm font-bold text-white disabled:opacity-50" data-testid="map-save">
              {busy ? 'সংরক্ষণ হচ্ছে…' : form.id ? 'বদল সংরক্ষণ' : 'ম্যাপে যোগ করুন'}
            </button>
            {(form.id || form.lat != null) && (
              <button type="button" onClick={() => (setForm(blank(form.kind, form.area)), setMsg(null))} className="min-h-11 rounded-xl border border-line-strong px-4 text-sm font-bold text-ink">
                নতুন
              </button>
            )}
          </div>
        </div>
      </div>

      {/* all pins */}
      <section className="space-y-3 rounded-2xl border border-line bg-surface p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-extrabold text-ink">
            সব পিন <span className="text-sm font-semibold text-ink-soft">· মোট {bnNum(total)}টি</span>
          </h3>
        </div>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_11rem_11rem]">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="খুঁজুন — নাম, এলাকা…" className={inputCls} data-testid="map-search" />
          <select value={kind} onChange={(e) => setKind(e.target.value)} className={inputCls} aria-label="ধরন">
            <option value="">সব ধরন</option>
            {MAP_KINDS.map((k) => (
              <option key={k.key} value={k.key}>
                {k.emoji} {k.label}
              </option>
            ))}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls} aria-label="অবস্থা">
            <option value="">সব অবস্থা</option>
            <option value="approved">প্রকাশিত</option>
            <option value="pending">অপেক্ষায়</option>
            <option value="hidden">লুকানো</option>
          </select>
        </div>
        <p className="text-xs font-semibold text-ink-soft">
          মোট {bnNum(total)}টি · দেখানো হচ্ছে {bnNum(total ? (page - 1) * PER + 1 : 0)}–{bnNum(Math.min(total, (page - 1) * PER + (rows?.length ?? 0)))} · প্রতি পেজে {bnNum(PER)}টি
        </p>
        <div className="space-y-2">
          {rows === null && <p className="rounded-xl border border-line p-6 text-center text-sm text-ink-soft">লোড হচ্ছে…</p>}
          {rows?.map((m) => {
            const k = kindInfo(m.kind);
            const st = STATUS[m.status ?? 'approved'] ?? STATUS.approved;
            const expired = m.expires_at && +new Date(m.expires_at) < Date.now();
            return (
              <div key={m.id} className={`rounded-2xl border border-line bg-surface p-3.5 sm:flex sm:items-center sm:gap-4 ${m.status === 'hidden' || expired ? 'opacity-70' : ''}`} data-testid="map-row">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg text-white" style={{ background: k.color }} aria-hidden>
                    {k.emoji}
                  </span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5">
                      <b className="break-words text-[15px] text-ink">{m.label}</b>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${st[1]}`}>{expired ? 'মেয়াদ শেষ' : st[0]}</span>
                    </p>
                    <p className="text-xs text-ink-soft">
                      {k.label} · {SOURCE[m.source ?? 'admin'] ?? m.source}
                      {m.area_label ? ` · ${m.area_label}` : ''}
                      {m.created_at ? ` · ${timeAgoBn(m.created_at)}` : ''}
                    </p>
                    {m.description && <p className="mt-0.5 line-clamp-2 text-xs text-ink-soft">{m.description}</p>}
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-1.5 sm:mt-0 sm:flex sm:shrink-0">
                  <button onClick={() => edit(m)} className={`${BTN_EDIT} flex min-h-10 items-center justify-center !rounded-xl !px-3`} data-testid="map-edit">
                    এডিট
                  </button>
                  <button onClick={() => toggle(m)} className="flex min-h-10 items-center justify-center rounded-xl bg-overlay px-3 text-xs font-bold text-ink">
                    {m.status === 'hidden' ? 'দেখান' : 'লুকান'}
                  </button>
                  <button onClick={() => remove(m)} className={`${BTN_DELETE} flex min-h-10 items-center justify-center !rounded-xl !px-3`} data-testid="map-delete">
                    মুছুন
                  </button>
                </div>
              </div>
            );
          })}
          {rows && !rows.length && <p className="rounded-xl border border-line p-6 text-center text-sm text-ink-soft">মিলে এমন কিছু নেই।</p>}
        </div>
        <Pager page={page} pages={pages} onPage={setPage} testId="map-pager" />
      </section>
    </div>
  );
}
