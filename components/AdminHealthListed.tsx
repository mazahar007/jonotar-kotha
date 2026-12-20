'use client';

import { useEffect, useState } from 'react';
import Dropdown from './Dropdown';
import Pager from './Pager';
import { useConfirm } from './ConfirmProvider';
import { BTN_DELETE, BTN_EDIT } from './adminStyles';
import { bnNum, timeAgoBn } from '@/lib/time';
import type { HealthDoctor, ListedPharmacy, ListedTest } from '@/lib/health-types';

type Kind = 'doctor' | 'test' | 'pharmacy';
type AnyRow = HealthDoctor | ListedTest | ListedPharmacy;
const PER = 20;
const API: Record<Kind, string> = { doctor: '/api/health-services/doctors', test: '/api/health-services/test-prices', pharmacy: '/api/health-services/pharmacies' };
const TITLE: Record<Kind, string> = { doctor: '👨‍⚕️ সব ডাক্তার', test: '🧪 সব টেস্টের খরচ', pharmacy: '💊 সব ফার্মেসি' };
const NOTE: Record<Kind, string> = {
  doctor: 'আপনার হাতে যোগ করা ডাক্তার আগে, তারপর প্রকাশিত তালিকা থেকে ইমপোর্ট করা ডাক্তার — একই তালিকায়। একই নামে একই জায়গার ডুপ্লিকেট বাদ দেওয়া হয়েছে।',
  test: 'আপনার যোগ করা দাম আগে, তারপর হাসপাতালের দামের পাতা, sasthyaseba.com ও সরকারি ফি-চার্ট থেকে সংগ্রহ করা দাম — একই তালিকায়। ডুপ্লিকেট বাদ দেওয়া হয়েছে; ডেটা-ফাইলের সারি এডিট/যাচাই/মুছলে সংশোধনটা সাইটে দেখায়, “আগের তথ্য” চাপলে মূল তথ্য ফিরে আসে।',
  pharmacy: 'আপনার যাচাই করা ফার্মেসি আগে, তারপর OpenStreetMap থেকে নেওয়া ফার্মেসি (ফোন নম্বর নেই) — একই তালিকায়। একই জায়গার ডুপ্লিকেট বাদ দেওয়া হয়েছে; ডেটা-ফাইলের সারি এডিট/যাচাই/মুছলে সংশোধনটা সাইটে দেখায়।',
};

const hdr = { 'Content-Type': 'application/json' };
const postAdmin = (body: unknown) => fetch('/api/admin/health', { method: 'POST', headers: hdr, body: JSON.stringify(body) });
const money = (n: number) => `৳${bnNum(n.toLocaleString('en-IN'))}`;

const titleOf = (k: Kind, r: AnyRow) => (r as { name: string }).name;
const subOf = (k: Kind, r: AnyRow): string[] => {
  if (k === 'doctor') {
    const d = r as HealthDoctor;
    return [[d.specialty, d.degrees].filter(Boolean).join(' · '), [d.facility_name || d.chamber, d.district_name].filter(Boolean).join(' · ')].filter(Boolean);
  }
  if (k === 'test') {
    const t = r as ListedTest;
    return [[t.facility_name, t.district_name, t.category].filter(Boolean).join(' · ')];
  }
  const p = r as ListedPharmacy;
  return [[p.upazila, p.district_name, p.address].filter(Boolean).join(' · ')];
};
const detailOf = (k: Kind, r: AnyRow): [string, string][] => {
  const v = (x: unknown) => (x == null ? '' : String(x));
  if (k === 'doctor') {
    const d = r as HealthDoctor;
    return [['বিশেষজ্ঞতা', v(d.specialty)], ['ডিগ্রি', v(d.degrees)], ['কর্মস্থল', v(d.facility_name || d.chamber)], ['জেলা', v(d.district_name)], ['এরিয়া', v(d.area)]];
  }
  if (k === 'test') {
    const t = r as ListedTest;
    return [['টেস্ট', t.name], ['ধরন', t.category], ['দাম', money(t.price)], ['অফার দাম', t.offer_price != null ? money(t.offer_price) : ''], ['কেন্দ্র', t.facility_name], ['ঠিকানা', t.address], ['জেলা', v(t.district_name)], ['তথ্যের উৎস', t.source], ['সংগ্রহ', t.collected]];
  }
  const p = r as ListedPharmacy;
  return [['নাম', p.name], ['অন্য নাম', v(p.alt_name)], ['ধরন', p.type], ['চেইন', v(p.chain)], ['জেলা', v(p.district_name)], ['উপজেলা/থানা', v(p.upazila)], ['ইউনিয়ন/ওয়ার্ড', v(p.union)], ['ঠিকানা', v(p.address)]];
};

/** One of the admin's own (hand-added, checked) rows, in a shape every list can show. */
export interface MineItem {
  id: number;
  title: string;
  subs: string[];
  price?: string;
  at: string | null;
  div: number | null;
  dist: number | null;
  /** এরিয়া / উপজেলা name */
  area?: string | null;
  hay: string;
  raw: unknown;
}

/**
 * ONE list per kind: the admin's own checked rows first, then the published list (imported doctors, the data-file
 * test prices and pharmacies) — same four buttons everywhere: বিস্তারিত · ✓ যাচাই · এডিট · মুছুন. Search and
 * বিভাগ/জেলা apply to both. Doctors are database rows; tests and pharmacies come from data files, so the admin's
 * changes to those are stored as overrides.
 */
export default function AdminHealthListed({
  kind,
  total,
  mine,
  districts,
  divisions,
  refreshToken = 0,
  onMine,
  onNew,
  onChanged,
}: {
  kind: Kind;
  /** published-list size, before filters */
  total: number;
  mine: MineItem[];
  districts: { id: number; name_bn: string; division_id: number }[];
  divisions: { id: number; name_bn: string }[];
  refreshToken?: number;
  onMine: { view: (raw: unknown) => void; edit: (raw: unknown) => void; verify: (raw: unknown) => void; remove: (raw: unknown, title: string) => void };
  onNew?: () => void;
  onChanged?: () => void;
}) {
  const ask = useConfirm();
  const [q, setQ] = useState('');
  const [div, setDiv] = useState('all');
  const [dist, setDist] = useState('all');
  // এরিয়া (doctors) / উপজেলা (pharmacies) / কেন্দ্র (tests) — the same pickers the public /health page has
  const [area, setArea] = useState('all');
  const [fac, setFac] = useState('all');
  const [areaOpts, setAreaOpts] = useState<string[]>([]);
  const [facOpts, setFacOpts] = useState<{ id: number; name: string; n: number }[]>([]);
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<AnyRow[] | null>(null);
  const [count, setCount] = useState(total);
  const [tick, setTick] = useState(0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<AnyRow | null>(null);
  const [editing, setEditing] = useState<AnyRow | null>(null);

  // my rows: filtered here (they are few)
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const mineF = mine.filter(
    (m) =>
      (dist === 'all' ? div === 'all' || m.div === Number(div) : m.dist === Number(dist)) &&
      (area === 'all' || (m.area ?? '') === area) &&
      (kind !== 'test' || fac === 'all') &&
      words.every((w) => m.hay.includes(w))
  );
  const M = mineF.length;
  const from = page * PER;
  const mineSlice = mineF.slice(from, from + PER);
  const needListed = PER - mineSlice.length;
  const listedOffset = Math.max(0, from - M);

  useEffect(() => setPage(0), [q, div, dist, area, fac]);
  useEffect(() => setArea('all'), [dist]);
  // এরিয়া choices: doctors use the district's place areas; pharmacies get theirs with each page of results
  useEffect(() => {
    if (kind !== 'doctor' || dist === 'all') return setAreaOpts(kind === 'pharmacy' ? areaOpts : []);
    let live = true;
    fetch(`/api/health-services/registry?areas=1&district=${dist}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && setAreaOpts(Array.isArray(d?.areas) ? d.areas : []))
      .catch(() => live && setAreaOpts([]));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, dist]);
  const areaParam = (u: URLSearchParams) => {
    if (area !== 'all') u.set(kind === 'pharmacy' ? 'upazila' : 'area', area);
    if (kind === 'test' && fac !== 'all') u.set('facility', fac);
  };
  useEffect(() => {
    let live = true;
    if (needListed <= 0) {
      setRows([]);
      return;
    }
    setRows(null);
    const u = new URLSearchParams({ offset: String(listedOffset), limit: String(needListed), t: String(tick + refreshToken * 1000) });
    if (q.trim().length >= 3) u.set('q', q.trim());
    if (dist !== 'all') u.set('district', dist);
    else if (div !== 'all') u.set('division', div);
    if (kind !== 'doctor' || dist !== 'all') areaParam(u);
    const t = setTimeout(
      () =>
        fetch(`${API[kind]}?${u}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (!live) return;
            setRows(d?.rows ?? []);
            setCount(typeof d?.total === 'number' ? d.total : 0);
            if (kind === 'pharmacy') setAreaOpts(Array.isArray(d?.upazilas) ? d.upazilas.map((x: { name: string }) => x.name) : []);
            if (kind === 'test' && Array.isArray(d?.facilities)) setFacOpts(d.facilities);
          })
          .catch(() => live && setRows([])),
      q.trim().length >= 3 ? 400 : 0
    );
    return () => {
      live = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, q, div, dist, area, fac, page, tick, refreshToken, needListed, listedOffset]);

  // the published list's total is only known once a page of it was fetched
  useEffect(() => {
    if (needListed > 0) return;
    const u = new URLSearchParams({ offset: '0', limit: '1' });
    if (q.trim().length >= 3) u.set('q', q.trim());
    if (dist !== 'all') u.set('district', dist);
    else if (div !== 'all') u.set('division', div);
    areaParam(u);
    fetch(`${API[kind]}?${u}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (typeof d?.total === 'number') setCount(d.total);
        if (kind === 'pharmacy') setAreaOpts(Array.isArray(d?.upazilas) ? d.upazilas.map((x: { name: string }) => x.name) : []);
        if (kind === 'test' && Array.isArray(d?.facilities)) setFacOpts(d.facilities);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, q, div, dist, area, fac, needListed]);

  async function act(body: unknown, okText: string) {
    setBusy(true);
    setMsg(null);
    const res = await postAdmin(body).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setMsg({ ok: false, text: (await res?.json().catch(() => ({})))?.error || 'কাজটি হয়নি' });
      return false;
    }
    setMsg({ ok: true, text: okText });
    setTick((n) => n + 1);
    onChanged?.();
    return true;
  }
  const ovKind = kind === 'test' ? 'test' : 'pharmacy';

  const verify = (r: AnyRow) => (kind === 'doctor' ? act({ action: 'verify', entity: 'doctor', id: r.id }, '✓ আজ যাচাই করা হিসেবে চিহ্নিত হয়েছে') : act({ action: 'override', kind: ovKind, id: r.id, patch: { verified: new Date().toISOString() } }, '✓ আজ যাচাই করা হিসেবে চিহ্নিত হয়েছে'));
  const remove = async (r: AnyRow) => {
    if (!(await ask({ message: `“${titleOf(kind, r)}” ${kind === 'doctor' ? 'মুছে যাবে।' : 'তালিকা থেকে সরে যাবে।'}` }))) return;
    if (kind === 'doctor') await act({ action: 'delete', entity: 'doctor', id: r.id }, 'মোছা হয়েছে');
    else await act({ action: 'override', kind: ovKind, id: r.id, patch: { hidden: true } }, 'তালিকা থেকে সরানো হয়েছে');
  };

  const totalAll = M + count;
  const pages = Math.max(1, Math.ceil(totalAll / PER));
  const shownTotal = !q.trim() && div === 'all' && dist === 'all' && area === 'all' && fac === 'all' ? mine.length + total : totalAll;
  const allAreas = [...new Set([...areaOpts, ...mineF.map((m) => m.area ?? '').filter(Boolean), ...(area !== 'all' ? [area] : [])])].sort((a, b) => a.localeCompare(b, 'bn'));
  const shownFrom = totalAll ? from + 1 : 0;
  const shownTo = Math.min(totalAll, from + mineSlice.length + (rows?.length ?? 0));
  return (
    <section className="space-y-3 rounded-2xl border border-line bg-surface p-3 sm:p-4" data-testid={`admin-listed-${kind}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-extrabold text-ink">
            {TITLE[kind]} <span className="text-sm font-semibold text-ink-soft">· মোট {bnNum(shownTotal)}টি</span>
          </h3>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{NOTE[kind]}</p>
        </div>
        {onNew && (
          <button type="button" onClick={onNew} className="btn-gradient flex min-h-11 shrink-0 items-center rounded-xl px-4 text-sm font-bold text-white" data-testid="listed-new">
            + নতুন যোগ করুন
          </button>
        )}
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="খুঁজুন — নাম, জায়গা…" className="min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand" data-testid="listed-search" />
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center" data-testid="listed-area">
        <Dropdown compact label="বিভাগ" className="min-w-0 sm:w-52" value={div} onChange={(v) => (setDiv(v), setDist('all'))} options={[{ value: 'all', label: 'সব বিভাগ' }, ...divisions.map((d) => ({ value: String(d.id), label: d.name_bn }))]} />
        <Dropdown compact label="জেলা" className="min-w-0 sm:w-52" value={dist} onChange={setDist} options={[{ value: 'all', label: 'সব জেলা' }, ...districts.filter((d) => div === 'all' || d.division_id === Number(div)).map((d) => ({ value: String(d.id), label: d.name_bn }))]} />
        {kind === 'test' ? (
          <Dropdown
            compact
            label="কেন্দ্র"
            className="col-span-2 min-w-0 sm:col-span-1 sm:w-64"
            value={fac}
            onChange={setFac}
            options={[{ value: 'all', label: 'সব কেন্দ্র' }, ...facOpts.map((f) => ({ value: String(f.id), label: `${f.name} (${bnNum(f.n)})` }))]}
          />
        ) : (
          <Dropdown
            compact
            label={kind === 'pharmacy' ? 'উপজেলা / থানা' : 'এরিয়া'}
            className="col-span-2 min-w-0 sm:col-span-1 sm:w-52"
            value={area}
            disabled={dist === 'all' || allAreas.length === 0}
            onChange={setArea}
            options={[{ value: 'all', label: dist === 'all' ? 'আগে জেলা বাছুন' : allAreas.length ? (kind === 'pharmacy' ? 'সব উপজেলা' : 'সব এরিয়া') : 'এরিয়া দেওয়া নেই' }, ...allAreas.map((a) => ({ value: a, label: a }))]}
          />
        )}
        {(div !== 'all' || dist !== 'all' || area !== 'all' || fac !== 'all') && (
          <button type="button" onClick={() => (setDiv('all'), setDist('all'), setArea('all'), setFac('all'))} className="col-span-2 min-h-10 rounded-xl px-3 text-sm font-bold text-brand underline underline-offset-2 sm:col-span-1">
            ✕ ফিল্টার মুছুন
          </button>
        )}
      </div>
      <p className="text-xs font-semibold text-ink-soft" data-testid="listed-summary">
        মোট {bnNum(totalAll)}টি · দেখানো হচ্ছে {bnNum(shownFrom)}–{bnNum(shownTo)} · প্রতি পেজে {bnNum(PER)}টি
      </p>
      {msg && <p className={`rounded-xl px-3 py-2 text-sm font-semibold ${msg.ok ? 'bg-emerald-500/12 text-emerald-600' : 'bg-red-500/10 text-red-500'}`}>{msg.text}</p>}

      <div className="space-y-2">
        {mineSlice.map((m) => (
          <div key={`mine-${m.id}`} className="rounded-2xl border border-line bg-surface p-3.5 transition hover:border-line-strong sm:flex sm:items-center sm:gap-4" data-testid="listed-row" data-src="mine">
            <button type="button" onClick={() => onMine.view(m.raw)} className="block w-full min-w-0 text-left sm:flex-1" aria-label="বিস্তারিত দেখুন">
              <span className="mb-1.5 flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-600">✓ হাতে যোগ করা</span>
                <span className="text-[11px] text-ink-soft">{m.at ? `শেষ যাচাই: ${timeAgoBn(m.at)}` : 'যাচাই হয়নি'}</span>
              </span>
              <span className="line-clamp-2 block text-[15px] font-bold leading-snug text-ink">{m.title}</span>
              {m.subs.filter(Boolean).map((x, i) => (
                <span key={i} className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-ink-soft">
                  {x}
                </span>
              ))}
              {m.price && <span className="mt-1 block text-sm font-extrabold text-ink">{m.price}</span>}
            </button>
            <Actions onView={() => onMine.view(m.raw)} onVerify={() => onMine.verify(m.raw)} onEdit={() => onMine.edit(m.raw)} onDelete={() => onMine.remove(m.raw, m.title)} busy={busy} />
          </div>
        ))}
        {rows === null && <p className="rounded-xl border border-line p-6 text-center text-sm text-ink-soft">লোড হচ্ছে…</p>}
        {rows?.map((r) => {
          const at = (r as { verified_at?: string | null }).verified_at ?? null;
          const edited = !!(r as { edited?: boolean }).edited;
          return (
            <div key={`${kind}-${r.id}`} className="rounded-2xl border border-line bg-surface p-3.5 transition hover:border-line-strong sm:flex sm:items-center sm:gap-4" data-testid="listed-row" data-src="listed">
              <button type="button" onClick={() => setViewing(r)} className="block w-full min-w-0 text-left sm:flex-1" aria-label="বিস্তারিত দেখুন">
                <span className="mb-1.5 flex flex-wrap items-center gap-1.5">
                  {at ? <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-600">✓ যাচাই করা</span> : <span className="rounded-full bg-overlay px-2 py-0.5 text-[11px] font-bold text-ink-soft">প্রকাশিত তালিকা</span>}
                  {edited && <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold text-sky-600">✏️ সংশোধিত</span>}
                  <span className="text-[11px] text-ink-soft">{at ? `শেষ যাচাই: ${timeAgoBn(at)}` : 'যাচাই হয়নি'}</span>
                </span>
                <span className="line-clamp-2 block text-[15px] font-bold leading-snug text-ink">{titleOf(kind, r)}</span>
                {subOf(kind, r).map((x, i) => (
                  <span key={i} className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-ink-soft">
                    {x}
                  </span>
                ))}
                {kind === 'test' && (
                  <span className="mt-1 block text-sm font-extrabold text-ink">
                    {money((r as ListedTest).price)}
                    {(r as ListedTest).offer_price != null && <span className="ml-2 text-xs font-semibold text-emerald-600">অফার {money((r as ListedTest).offer_price!)}</span>}
                  </span>
                )}
              </button>
              <Actions onView={() => setViewing(r)} onVerify={() => verify(r)} onEdit={() => (kind === 'doctor' ? onMine.edit(r) : setEditing(r))} onDelete={() => remove(r)} busy={busy} />
            </div>
          );
        })}
        {rows && !rows.length && !mineSlice.length && <p className="rounded-xl border border-line p-6 text-center text-sm text-ink-soft">মিলে এমন কিছু নেই।</p>}
      </div>

      <Pager
        page={page + 1}
        pages={pages}
        onPage={(p) => {
          setPage(p - 1);
          document.querySelector(`[data-testid="admin-listed-${kind}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
        testId="listed-pager"
      />

      {viewing && (
        <Modal title={titleOf(kind, viewing)} onClose={() => setViewing(null)}>
          <dl className="space-y-2">
            {detailOf(kind, viewing)
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="rounded-xl bg-overlay px-3 py-2">
                  <dt className="text-[11px] font-semibold text-ink-soft">{k}</dt>
                  <dd className="break-words text-sm font-semibold text-ink">{v}</dd>
                </div>
              ))}
          </dl>
          <div className="mt-3 flex gap-2">
            <button onClick={() => { const r = viewing; setViewing(null); if (kind === 'doctor') onMine.edit(r); else setEditing(r); }} className={`${BTN_EDIT} min-h-10 flex-1 !rounded-xl`}>
              এডিট
            </button>
            <button onClick={() => setViewing(null)} className="min-h-10 flex-1 rounded-xl bg-overlay text-sm font-bold text-ink">
              বন্ধ করুন
            </button>
          </div>
        </Modal>
      )}
      {editing && kind !== 'doctor' && (
        <EditModal
          kind={kind}
          row={editing}
          busy={busy}
          onClose={() => setEditing(null)}
          onSave={async (patch) => {
            if (await act({ action: 'override', kind: ovKind, id: editing.id, patch: { ...patch, verified: new Date().toISOString() } }, '✅ সংরক্ষণ হয়েছে — সাইটে আপনার সংশোধিত তথ্য দেখাবে')) setEditing(null);
          }}
          onReset={async () => {
            if (await act({ action: 'override_clear', kind: ovKind, id: editing.id }, '↺ মূল তথ্য ফিরে এসেছে')) setEditing(null);
          }}
        />
      )}
    </section>
  );
}

function Actions({ onView, onVerify, onEdit, onDelete, busy }: { onView: () => void; onVerify: () => void; onEdit: () => void; onDelete: () => void; busy: boolean }) {
  return (
    <div className="mt-3 grid grid-cols-4 gap-1.5 sm:mt-0 sm:flex sm:shrink-0">
      <button onClick={onView} className="flex min-h-10 items-center justify-center rounded-xl bg-overlay px-2 text-xs font-bold text-ink sm:px-3">
        বিস্তারিত
      </button>
      <button onClick={onVerify} disabled={busy} className="flex min-h-10 items-center justify-center rounded-xl bg-sky-500/15 px-2 text-xs font-bold text-sky-300 ring-1 ring-inset ring-sky-500/25 disabled:opacity-50 sm:px-3" data-testid="listed-verify">
        ✓ যাচাই
      </button>
      <button onClick={onEdit} className={`${BTN_EDIT} flex min-h-10 items-center justify-center !rounded-xl !px-2 sm:!px-3`} data-testid="listed-edit">
        এডিট
      </button>
      <button onClick={onDelete} disabled={busy} className={`${BTN_DELETE} flex min-h-10 items-center justify-center !rounded-xl !px-2 sm:!px-3`} data-testid="listed-delete">
        মুছুন
      </button>
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="বন্ধ করুন" onClick={onClose} className="absolute inset-0 bg-black/60" />
      <div className="relative max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-2xl sm:max-w-lg sm:rounded-3xl">
        <h3 className="mb-3 break-words pr-8 text-lg font-extrabold text-ink">{title}</h3>
        {children}
      </div>
    </div>
  );
}

const inputCls = 'min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand';

function EditModal({ kind, row, busy, onClose, onSave, onReset }: { kind: Kind; row: AnyRow; busy: boolean; onClose: () => void; onSave: (patch: Record<string, unknown>) => void; onReset: () => void }) {
  const t = row as ListedTest;
  const p = row as ListedPharmacy;
  const [f, setF] = useState<Record<string, string>>(
    kind === 'test'
      ? { name: t.name, price: String(t.price), offer_price: t.offer_price != null ? String(t.offer_price) : '' }
      : { name: p.name, upazila: p.upazila ?? '', union: p.union ?? '', address: p.address ?? '' }
  );
  const set = (k: string, v: string) => setF((x) => ({ ...x, [k]: v }));
  const L = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-ink-soft">{label}</span>
      {children}
    </label>
  );
  return (
    <Modal title={`এডিট — ${(row as { name: string }).name}`} onClose={onClose}>
      <div className="space-y-3">
        <L label={kind === 'test' ? 'টেস্টের নাম' : 'ফার্মেসির নাম'}>
          <input className={inputCls} value={f.name} onChange={(e) => set('name', e.target.value)} />
        </L>
        {kind === 'test' ? (
          <div className="grid grid-cols-2 gap-3">
            <L label="দাম (৳)">
              <input className={inputCls} type="number" min={0} value={f.price} onChange={(e) => set('price', e.target.value)} />
            </L>
            <L label="অফার দাম (ঐচ্ছিক)">
              <input className={inputCls} type="number" min={0} value={f.offer_price} onChange={(e) => set('offer_price', e.target.value)} />
            </L>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <L label="উপজেলা / থানা">
                <input className={inputCls} value={f.upazila} onChange={(e) => set('upazila', e.target.value)} />
              </L>
              <L label="ইউনিয়ন / ওয়ার্ড">
                <input className={inputCls} value={f.union} onChange={(e) => set('union', e.target.value)} />
              </L>
            </div>
            <L label="ঠিকানা">
              <input className={inputCls} value={f.address} onChange={(e) => set('address', e.target.value)} />
            </L>
          </>
        )}
        <div className="flex flex-wrap gap-2 pt-1">
          <button disabled={busy || !f.name.trim()} onClick={() => onSave(kind === 'test' ? { name: f.name, price: f.price, offer_price: f.offer_price === '' ? null : f.offer_price } : f)} className="btn-gradient min-h-11 flex-1 rounded-xl text-sm font-bold text-white disabled:opacity-50" data-testid="listed-save">
            সংরক্ষণ করুন
          </button>
          {(row as { edited?: boolean }).edited && (
            <button disabled={busy} onClick={onReset} className="min-h-11 rounded-xl border border-line-strong px-4 text-sm font-bold text-ink">
              ↺ আগের তথ্য
            </button>
          )}
          <button onClick={onClose} className="min-h-11 rounded-xl bg-overlay px-4 text-sm font-bold text-ink">
            বাতিল
          </button>
        </div>
      </div>
    </Modal>
  );
}
