'use client';

import { useCallback, useEffect, useState } from 'react';
import { IconCheck, IconX } from './icons';
import { useConfirm } from '@/components/ConfirmProvider';
import { BTN_CANCEL, BTN_DELETE, BTN_DELETE_ON_SELECTED, BTN_EDIT, BTN_EDIT_ON_SELECTED } from './adminStyles';
import Select from './Select';

export interface LocRow {
  id: number;
  name_bn: string;
  name_en: string;
  slug: string;
  sort_order: number;
  [k: string]: unknown;
}

async function fetchList(url: string): Promise<LocRow[]> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

/** ok, or the server's own explanation of what went wrong. */
async function mutate(url: string, method: string, body?: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.ok) return { ok: true };
    const data = await res.json().catch(() => ({}));
    return { ok: false, error: typeof data.error === 'string' ? data.error : undefined };
  } catch {
    return { ok: false, error: 'সার্ভারের সাথে যোগাযোগ করা যায়নি — ইন্টারনেট দেখে আবার চেষ্টা করুন' };
  }
}

interface ParentInfo {
  /** Column that points at the parent, e.g. 'division_id'. */
  key: string;
  /** বিভাগ / জেলা / উপজেলা */
  label: string;
  /** The currently opened parent (what new rows go under by default). */
  id: number;
  name: string;
  /** Every parent the admin may pick in the form. */
  options: { id: number; name: string }[];
}

/** "বিভাগ" → "বিভাগের", "জেলা" → "জেলার" */
const genitive = (label: string) => (label.endsWith('া') ? `${label}র` : `${label}ের`);
/** "বিভাগ" → "বিভাগে", "জেলা" → "জেলায়", "উপজেলা" → "উপজেলায়" */
const locative = (label: string) => (label.endsWith('া') ? `${label}য়` : `${label}ে`);

/** One level of the hierarchy (বিভাগ / জেলা / উপজেলা / থানা / ইউনিয়ন) with add/edit/delete. */
function LevelList({
  title,
  endpoint,
  rows,
  parent,
  selectedId,
  onSelect,
  onChanged,
  hint,
}: {
  title: string;
  endpoint: string;
  rows: LocRow[];
  parent?: ParentInfo;
  selectedId?: number | null;
  onSelect?: (id: number | null) => void;
  onChanged: () => void;
  hint?: string;
}) {
  const ask = useConfirm();
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const [form, setForm] = useState({ name_bn: '', name_en: '', slug: '', sort_order: 0 });
  const [parentId, setParentId] = useState<number | null>(null);
  const [error, setError] = useState('');

  function openNew() {
    setEditing('new');
    setError('');
    setParentId(parent?.id ?? null);
    setForm({ name_bn: '', name_en: '', slug: '', sort_order: rows.length + 1 });
  }

  function openEdit(r: LocRow) {
    setEditing(r.id);
    setError('');
    setParentId(parent ? Number(r[parent.key] ?? parent.id) : null);
    setForm({ name_bn: r.name_bn, name_en: r.name_en, slug: r.slug, sort_order: r.sort_order });
  }

  async function save() {
    if (!form.name_bn.trim()) {
      setError('নাম (বাংলা) লিখুন');
      return;
    }
    if (parent && !parentId) {
      setError(`কোন ${genitive(parent.label)} অধীনে যোগ হবে তা বেছে নিন`);
      return;
    }
    const body = { ...form, ...(parent && parentId ? { [parent.key]: parentId } : {}) };
    const saved =
      editing === 'new'
        ? await mutate(endpoint, 'POST', body)
        : await mutate(`${endpoint}/${editing}`, 'PATCH', body);
    if (saved.ok) {
      setEditing(null);
      onChanged();
    } else {
      setError(saved.error || 'সংরক্ষণ করা যায়নি');
    }
  }

  async function remove(r: LocRow) {
    if (!(await ask({ message: `"${r.name_bn}" মুছে যাবে — এর নিচের সব স্তরও মুছে যাবে।` }))) return;
    const del = await mutate(`${endpoint}/${r.id}`, 'DELETE');
    if (del.ok) {
      if (selectedId === r.id && onSelect) onSelect(null);
      onChanged();
    } else {
      alert(del.error || 'মোছা যায়নি');
    }
  }

  const inputCls =
    'w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand';

  return (
    <section className="rounded-2xl bg-surface border border-line p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-bold text-ink">{title}</h3>
        {parent && (
          <span className="inline-flex items-center rounded-full bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-300 ring-1 ring-inset ring-violet-500/25">
            {parent.name} {genitive(parent.label)} অধীনে
          </span>
        )}
      </div>
      {hint && <p className="mt-0.5 text-xs text-ink-soft">{hint}</p>}
      <div className="mt-3 space-y-1.5">
        {rows.length === 0 && (
          <p className="py-2 text-sm text-ink-soft">{parent ? `${parent.name} ${locative(parent.label)}` : ''} এখনো কিছু যোগ করা হয়নি।</p>
        )}
        {rows.map((r) => {
          const on = selectedId === r.id;
          return (
            <div key={r.id} className={`flex items-center gap-2 rounded-xl px-3 py-2 ${on ? 'btn-gradient text-white' : 'bg-cream'}`}>
              <button onClick={() => onSelect?.(on ? null : r.id)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-sm font-bold">{r.name_bn}</span>
                <span className="block truncate text-xs text-ink-soft">
                  {parent ? `${parent.name} ${parent.label} › ` : ''}
                  {r.name_en} · /{r.slug}
                </span>
              </button>
              <button onClick={() => openEdit(r)} className={on ? BTN_EDIT_ON_SELECTED : BTN_EDIT}>
                এডিট
              </button>
              <button onClick={() => remove(r)} className={on ? BTN_DELETE_ON_SELECTED : BTN_DELETE}>
                মুছুন
              </button>
            </div>
          );
        })}
      </div>

      {editing === null ? (
        <button
          onClick={openNew}
          className="mt-3 w-full rounded-xl border-2 border-dashed border-line-strong py-2.5 text-sm font-bold text-ink-soft"
        >
          + {title} যোগ করুন
        </button>
      ) : (
        <div className="mt-3 space-y-2 rounded-xl bg-cream p-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-ink">{editing === 'new' ? `নতুন ${title} যোগ করুন` : `${title} এডিট করুন`}</p>
            <button onClick={() => setEditing(null)} aria-label="বন্ধ করুন" className="flex h-7 w-7 items-center justify-center rounded-full bg-surface">
              <IconX className="h-4 w-4" />
            </button>
          </div>

          {parent && (
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-soft">কোন {genitive(parent.label)} অধীনে *</span>
              <Select value={parentId ?? ''} onChange={(e) => setParentId(e.target.value ? Number(e.target.value) : null)} className={inputCls}>
                <option value="">{parent.label} বেছে নিন</option>
                {parent.options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </Select>
            </label>
          )}

          <input value={form.name_bn} onChange={(e) => setForm({ ...form, name_bn: e.target.value })} placeholder="নাম (বাংলা) *" className={inputCls} />
          <input value={form.name_en} onChange={(e) => setForm({ ...form, name_en: e.target.value })} placeholder="Name (English)" className={inputCls} />
          <div className="grid grid-cols-2 gap-2">
            <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="slug (english-url)" className={inputCls} />
            <input type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} placeholder="ক্রম" className={inputCls} />
          </div>

          {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-300">{error}</p>}

          <div className="grid grid-cols-2 gap-2">
            <button onClick={save} className="flex items-center justify-center gap-2 rounded-xl btn-gradient py-2.5 text-sm font-bold text-white">
              <IconCheck className="h-4 w-4" /> সংরক্ষণ করুন
            </button>
            <button type="button" onClick={() => setEditing(null)} className={`rounded-xl py-2.5 text-sm ${BTN_CANCEL}`}>
              বাতিল
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/** Admin → লোকেশন tab: full বিভাগ → জেলা → উপজেলা → থানা/ইউনিয়ন tree management. */
export default function AdminLocations() {
  const [divisions, setDivisions] = useState<LocRow[]>([]);
  const [districts, setDistricts] = useState<LocRow[]>([]);
  const [upazilas, setUpazilas] = useState<LocRow[]>([]);
  const [thanas, setThanas] = useState<LocRow[]>([]);
  const [unions, setUnions] = useState<LocRow[]>([]);

  const [divisionId, setDivisionId] = useState<number | null>(null);
  const [districtId, setDistrictId] = useState<number | null>(null);
  const [upazilaId, setUpazilaId] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    setDivisions(await fetchList('/api/locations/divisions'));
    if (divisionId) {
      setDistricts(await fetchList(`/api/locations/districts?division_id=${divisionId}`));
    } else setDistricts([]);
    if (districtId) {
      setUpazilas(await fetchList(`/api/locations/upazilas?district_id=${districtId}`));
    } else setUpazilas([]);
    if (upazilaId) {
      const [t, u] = await Promise.all([
        fetchList(`/api/locations/thanas?upazila_id=${upazilaId}`),
        fetchList(`/api/locations/unions?upazila_id=${upazilaId}`),
      ]);
      setThanas(t);
      setUnions(u);
    } else {
      setThanas([]);
      setUnions([]);
    }
  }, [divisionId, districtId, upazilaId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  function pickDivision(id: number | null) {
    setDivisionId(id);
    setDistrictId(null);
    setUpazilaId(null);
  }
  function pickDistrict(id: number | null) {
    setDistrictId(id);
    setUpazilaId(null);
  }

  const name = (rows: LocRow[], id: number | null) => rows.find((r) => r.id === id)?.name_bn ?? '';
  const opts = (rows: LocRow[]) => rows.map((r) => ({ id: r.id, name: r.name_bn }));
  const divisionName = name(divisions, divisionId);
  const districtName = name(districts, districtId);
  const upazilaName = name(upazilas, upazilaId);

  const crumb = (label: string, onClick: () => void, last = false) => (
    <button
      key={label}
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-xs font-bold transition ${last ? 'btn-gradient text-white' : 'bg-overlay text-ink hover:bg-overlay-strong'}`}
    >
      {label}
    </button>
  );
  const sep = (k: string) => (
    <span key={k} aria-hidden className="text-ink-soft">
      ›
    </span>
  );

  return (
    <div className="space-y-4">
      <p className="rounded-2xl bg-surface border border-line p-4 text-sm text-ink-soft shadow-sm">
        ধাপে ধাপে পুরো বাংলাদেশের এলাকা যোগ করা যাবে: প্রথমে <b>বিভাগ</b> বেছে নিন → তারপর{' '}
        <b>জেলা</b> → <b>উপজেলা</b> → <b>থানা</b> ও <b>ইউনিয়ন</b>। প্রতিটি স্তরে নামের উপর ক্লিক
        করলে পরের স্তর খুলবে। প্রতিটি নতুন এলাকা যোগ করার সময় কোন বিভাগ/জেলা/উপজেলার অধীনে যাবে
        তা ফর্মে দেখা যাবে ও বদলানো যাবে।
      </p>

      {/* where am I: বিভাগ › জেলা › উপজেলা */}
      <nav aria-label="বর্তমান অবস্থান" className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3">
        <span className="text-xs font-semibold text-ink-soft">বর্তমান অবস্থান:</span>
        {crumb('সব বিভাগ', () => pickDivision(null), !divisionId)}
        {divisionId && [sep('s1'), crumb(`${divisionName} বিভাগ`, () => pickDivision(divisionId), !districtId)]}
        {districtId && [sep('s2'), crumb(`${districtName} জেলা`, () => pickDistrict(districtId), !upazilaId)]}
        {upazilaId && [sep('s3'), crumb(`${upazilaName} উপজেলা`, () => setUpazilaId(upazilaId), true)]}
      </nav>

      <LevelList title="বিভাগ" endpoint="/api/locations/divisions" rows={divisions} selectedId={divisionId} onSelect={pickDivision} onChanged={refresh} />

      {divisionId && (
        <LevelList
          title="জেলা"
          endpoint="/api/locations/districts"
          rows={districts}
          parent={{ key: 'division_id', label: 'বিভাগ', id: divisionId, name: divisionName, options: opts(divisions) }}
          selectedId={districtId}
          onSelect={pickDistrict}
          onChanged={refresh}
        />
      )}

      {districtId && (
        <LevelList
          title="উপজেলা"
          endpoint="/api/locations/upazilas"
          rows={upazilas}
          parent={{ key: 'district_id', label: 'জেলা', id: districtId, name: districtName, options: opts(districts) }}
          selectedId={upazilaId}
          onSelect={setUpazilaId}
          onChanged={refresh}
        />
      )}

      {upazilaId && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
          <LevelList
            title="থানা"
            endpoint="/api/locations/thanas"
            rows={thanas}
            parent={{ key: 'upazila_id', label: 'উপজেলা', id: upazilaId, name: upazilaName, options: opts(upazilas) }}
            onChanged={refresh}
          />
          <LevelList
            title="ইউনিয়ন"
            endpoint="/api/locations/unions"
            rows={unions}
            parent={{ key: 'upazila_id', label: 'উপজেলা', id: upazilaId, name: upazilaName, options: opts(upazilas) }}
            onChanged={refresh}
          />
        </div>
      )}
    </div>
  );
}
