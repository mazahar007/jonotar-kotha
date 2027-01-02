'use client';

import { ListSkeleton } from '@/components/Skeleton';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useConfirm } from '@/components/ConfirmProvider';
import { BTN_CANCEL, BTN_DELETE, BTN_EDIT } from './adminStyles';
import Pager, { paginate } from './Pager';
import Dropdown, { SuggestInput } from './Dropdown';
import AdminRegistryImport from './AdminRegistryImport';
import AdminHealthListed, { type MineItem } from './AdminHealthListed';
import { makeMatcher } from '@/lib/search-match';
import {
  COMMON_TESTS,
  FACILITY_KINDS,
  FACILITY_TYPES,
  facilityType,
  mapOpenUrl,
  type FacilityType,
  kindOf,
  priceLabel,
  SPECIALTIES,
  type HealthDoctor,
  type HealthFacility,
  type HealthFeedback,
  type HealthTest,
  type RegistryPage,
  registryTypeBn,
} from '@/lib/health-types';
import { bnNum, timeAgoBn } from '@/lib/time';

const inputCls = 'w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-brand';
const labelCls = 'mb-1.5 block text-xs font-semibold text-ink-soft';
const STALE = 30 * 86_400_000;

type Entity = 'facility' | 'doctor' | 'test';
type View = Entity | 'feedback' | 'pharmacy';
type Row = Record<string, unknown> & { id: number };
interface AdminData {
  facilities: HealthFacility[];
  doctors: HealthDoctor[];
  tests: HealthTest[];
  feedback: HealthFeedback[];
  needs_sql?: boolean;
  needs_area_sql?: boolean;
  needs_v28_sql?: boolean;
  registry_total?: number;
  doctor_list_total?: number;
  test_list_total?: number;
  pharmacy_list_total?: number;
}

async function post(body: unknown) {
  const res = await fetch('/api/admin/health', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error || 'কাজটি করা যায়নি');
  return d;
}

const EMPTY: Record<Entity, Row> = {
  facility: { id: 0, kind: 'hospital', name: '', phone: '', address: '', district_id: '', area: '', map_url: '', departments: '', notes: '', is_24h: false, open_night: false, govt: false, sort_order: 100 },
  doctor: { id: 0, photo_url: '', name: '', specialty: '', degrees: '', facility_id: '', chamber: '', days: '', time_text: '', fee_min: '', fee_max: '', serial_phone: '', district_id: '' },
  test: { id: 0, facility_id: '', test_name: '', price_min: '', price_max: '' },
};

/**
 * Admin "স্বাস্থ্য সেবা": hospitals / clinics / diagnostics / pharmacies /
 * ambulances, doctors' chambers, test prices, and the visitors' "তথ্য ভুল?"
 * reports. Saving a row, or "✓ আজ যাচাই", stamps it as checked today — that
 * date is what visitors see as "শেষ যাচাই".
 */
export default function AdminHealth() {
  const ask = useConfirm();
  const [view, setView] = useState<View>('facility');
  const [data, setData] = useState<AdminData | null>(null);
  const [districts, setDistricts] = useState<{ id: number; name_bn: string; division_id: number }[]>([]);
  const [divisions, setDivisions] = useState<{ id: number; name_bn: string }[]>([]);
  // বিভাগ → জেলা filter for the lists ('all' or an id)
  const [fDiv, setFDiv] = useState<'all' | number>('all');
  const [fDist, setFDist] = useState<'all' | number>('all');
  const [fArea, setFArea] = useState<string>('all');
  const [fUnion, setFUnion] = useState<string>('all');
  const [fType, setFType] = useState<'all' | FacilityType>('all');
  // a quick kind filter on the প্রতিষ্ঠান list: the 🚑 / 💊 tiles show only those kinds
  const [fKind, setFKind] = useState<'all' | 'ambulance' | 'pharmacy'>('all');
  // each list (হাসপাতাল, 🚑, 💊, ডাক্তার …) keeps its own search + area — picking an area in one never changes another
  const savedFilters = useRef(new Map<string, { q: string; fDiv: 'all' | number; fDist: 'all' | number; fArea: string; fUnion: string; fType: 'all' | FacilityType }>());
  const listKey = (v: View, k: string) => (v === 'facility' ? `facility|${k}` : v);
  function switchList(v: View, k: 'all' | 'ambulance' | 'pharmacy' = 'all') {
    savedFilters.current.set(listKey(view, fKind), { q, fDiv, fDist, fArea, fUnion, fType });
    const next = savedFilters.current.get(listKey(v, k));
    setQ(next?.q ?? '');
    setFDiv(next?.fDiv ?? 'all');
    setFDist(next?.fDist ?? 'all');
    setFArea(next?.fArea ?? 'all');
    setFUnion(next?.fUnion ?? 'all');
    setFType(next?.fType ?? 'all');
    setView(v);
    setFKind(k);
  }
  const [editing, setEditing] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [q, setQ] = useState('');
  const [viewing, setViewing] = useState<Row | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  // প্রতিষ্ঠান: the admin's checked list, or the DGHS registry (paged on the server)
  const [reg, setReg] = useState<RegistryPage | null>(null);
  const [regPage, setRegPage] = useState(1);
  const [regTick, setRegTick] = useState(0);
  const [regAreas, setRegAreas] = useState<string[]>([]);
  const [regUnions, setRegUnions] = useState<string[]>([]);
  // bumps after every reload so the published lists below refetch
  const [ver, setVer] = useState(0);

  const load = useCallback(async () => {
    const d = await fetch('/api/admin/health', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    setData(d ?? { facilities: [], doctors: [], tests: [], feedback: [] });
    setVer((v) => v + 1);
  }, []);
  useEffect(() => {
    load();
    fetch('/api/locations/districts')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setDistricts(d))
      .catch(() => {});
    fetch('/api/locations/divisions')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setDivisions(d))
      .catch(() => {});
  }, [load]);

  const facilityName = useMemo(() => new Map((data?.facilities ?? []).map((f) => [f.id, f.name])), [data]);
  const openFeedback = (data?.feedback ?? []).filter((f) => !f.resolved).length;

  async function run(body: unknown, ok: string) {
    setBusy(true);
    setMsg(null);
    try {
      await post(body);
      setMsg({ ok: true, text: ok });
      await load();
      setRegTick((t) => t + 1);
      return true;
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'কাজটি করা যায়নি' });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!editing || view === 'feedback') return;
    const { id, ...rest } = editing;
    const payload: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rest)) {
      if (['created_at', 'verified_at', 'district_name', 'division_id', 'division_name', 'effective_district_id', 'facility_name', 'facility_phone', 'facility_address', 'is_demo'].includes(k)) continue;
      if (k === 'area' && view !== 'facility') continue;
      payload[k] = v;
    }
    if (await run({ action: 'save', entity: view, id: id || null, data: payload }, id ? 'সংরক্ষণ হয়েছে' : 'যোগ হয়েছে')) setEditing(null);
  }

  async function remove(entity: Entity, id: number, label: string) {
    const extra = entity === 'facility' ? ' এই প্রতিষ্ঠানের সব টেস্টের দামও মুছে যাবে।' : '';
    if (!(await ask({ message: `“${label}” মুছে যাবে।${extra}` }))) return;
    run({ action: 'delete', entity, id }, 'মুছে ফেলা হয়েছে');
  }

  const query = q.trim().toLowerCase();
  const matcher = useMemo(() => makeMatcher(q), [q]);
  const match = (...xs: (string | null | undefined)[]) => !query || matcher(xs);

  // What the current list is made of → options (with counts) and the filter.
  const geoOf = (view0: View) => {
    if (!data) return [] as { division_id?: number | null; district_id?: number | null; area?: string }[];
    if (view0 === 'facility') return data.facilities;
    if (view0 === 'doctor') return data.doctors.map((d) => ({ division_id: d.division_id, district_id: d.effective_district_id, area: d.area }));
    return data.tests;
  };
  const inDistrict = (r: { division_id?: number | null; district_id?: number | null }) =>
    (fDiv === 'all' || r.division_id === fDiv) && (fDist === 'all' || r.district_id === fDist);
  const inArea = (r: { division_id?: number | null; district_id?: number | null; area?: string }) =>
    inDistrict(r) && (fArea === 'all' || (r.area ?? '') === fArea);
  const geoRows = geoOf(view);
  const divCount = (id: number) => geoRows.filter((r) => r.division_id === id).length;
  const distCount = (id: number) => geoRows.filter((r) => r.district_id === id).length;
  const noArea = geoRows.filter((r) => !r.district_id).length;
  const areaOptions = (() => {
    const m = new Map<string, number>();
    for (const r of geoRows) if (inDistrict(r) && r.area) m.set(r.area, (m.get(r.area) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'bn'));
  })();
  const areaActive = fDiv !== 'all' || fDist !== 'all' || fArea !== 'all' || fUnion !== 'all';
  const filterCount = [fDiv !== 'all', fDist !== 'all', fArea !== 'all', view === 'facility' && fUnion !== 'all', view === 'facility' && fType !== 'all'].filter(Boolean).length;
  // এরিয়া suggestions for the form: what other entries in that জেলা already use
  const areasIn = (districtId: unknown) =>
    [...new Set((data?.facilities ?? []).filter((f) => String(f.district_id) === String(districtId) && f.area).map((f) => f.area as string))].sort((a, b) => a.localeCompare(b, 'bn'));
  const shownDistricts = districts.filter((d) => (fDiv === 'all' || d.division_id === fDiv) && (distCount(d.id) > 0 || fDist === d.id));

  // প্রতিষ্ঠান: one list — the admin's checked places first, then the DGHS
  // registry (paged on the server), 15 per page.
  const regMode = view === 'facility' && fKind === 'all' && (data?.registry_total ?? 0) > 0;
  const MERGED_PER = 15;
  const verifiedRows = view === 'facility' && data
    ? data.facilities.filter((f) => inArea(f) && (fUnion === 'all' || (f.union_bn ?? '') === fUnion) && (fType === 'all' || facilityType(f) === fType) && (fKind === 'all' || f.kind === fKind) && match(f.name, f.address, f.area, f.district_name, f.departments, f.notes, f.phone))
    : [];
  const vCount = verifiedRows.length;
  const mStart = (regPage - 1) * MERGED_PER;
  const vSlice = verifiedRows.slice(mStart, mStart + MERGED_PER);
  const regNeed = MERGED_PER - vSlice.length;
  const regOffset = Math.max(0, mStart - vCount);
  useEffect(() => setRegPage(1), [q, fDiv, fDist, fArea, fUnion, fType]);
  useEffect(() => {
    if (!regMode) return;
    const u = new URLSearchParams({ registry: '1', offset: String(regOffset), limit: String(Math.max(1, regNeed)) });
    if (fDiv !== 'all') u.set('division', String(fDiv));
    if (fDist !== 'all') u.set('district', String(fDist));
    if (fArea !== 'all') u.set('area', fArea);
    if (fUnion !== 'all') u.set('union', fUnion);
    if (fType !== 'all') u.set('type', fType);
    if (q.trim()) u.set('q', q.trim());
    let live = true;
    const t = setTimeout(() => {
      fetch(`/api/admin/health?${u}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => live && setReg(d))
        .catch(() => live && setReg(null));
    }, q.trim() ? 300 : 0);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [regMode, regPage, regTick, q, fDiv, fDist, fArea, fUnion, fType, regOffset, regNeed]);
  useEffect(() => {
    if (!regMode || fDist === 'all' || fArea === 'all') return setRegUnions([]);
    let live = true;
    fetch(`/api/health-services/registry?unions=1&district=${fDist}&area=${encodeURIComponent(fArea)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && setRegUnions(Array.isArray(d?.unions) ? d.unions : []))
      .catch(() => live && setRegUnions([]));
    return () => {
      live = false;
    };
  }, [regMode, fDist, fArea]);
  const unionOptions = [
    ...new Set([
      ...regUnions,
      ...(data?.facilities ?? []).filter((f) => f.union_bn && f.district_id === fDist && f.area === fArea).map((f) => f.union_bn as string),
    ]),
  ].sort((a, b) => a.localeCompare(b, 'bn'));
  useEffect(() => {
    if (!regMode || fDist === 'all') return setRegAreas([]);
    let live = true;
    fetch(`/api/health-services/registry?areas=1&district=${fDist}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && setRegAreas(Array.isArray(d?.areas) ? d.areas : []))
      .catch(() => live && setRegAreas([]));
    return () => {
      live = false;
    };
  }, [regMode, fDist]);

  const tabs: { id: View; label: string; n: number; kind?: 'ambulance' }[] = [
    { id: 'facility', label: '🏥 প্রতিষ্ঠান', n: (data?.facilities.length ?? 0) + (data?.registry_total ?? 0) },
    { id: 'doctor', label: '👨‍⚕️ ডাক্তারের চেম্বার', n: (data?.doctors.length ?? 0) + (data?.doctor_list_total ?? 0) },
    { id: 'test', label: '🧪 টেস্টের খরচ', n: (data?.tests.length ?? 0) + (data?.test_list_total ?? 0) },
    { id: 'pharmacy', label: '💊 ফার্মেসি', n: (data?.facilities ?? []).filter((f) => f.kind === 'pharmacy').length + (data?.pharmacy_list_total ?? 0) },
    { id: 'facility', kind: 'ambulance', label: '🚑 এম্বুলেন্স', n: (data?.facilities ?? []).filter((f) => f.kind === 'ambulance').length },
    { id: 'feedback', label: '⚠️ তথ্য ভুল রিপোর্ট', n: openFeedback },
  ];

  const facById = useMemo(() => new Map((data?.facilities ?? []).map((f) => [f.id, f])), [data]);
  /** The admin's own rows of a kind, in the shape the merged list shows. */
  function mineItems(v: 'doctor' | 'test' | 'pharmacy', d: AdminData): MineItem[] {
    const hay = (...xs: (string | null | undefined)[]) => xs.filter(Boolean).join(' ').toLowerCase();
    if (v === 'doctor')
      return d.doctors.map((x) => ({
        id: x.id,
        title: x.name,
        subs: [[x.specialty, x.degrees].filter(Boolean).join(' · '), [x.facility_name || x.chamber, priceLabel(x.fee_min, x.fee_max, bnNum)].filter(Boolean).join(' · ')],
        at: x.verified_at ?? null,
        div: x.division_id ?? null,
        dist: x.effective_district_id ?? null,
        area: x.area ?? null,
        hay: hay(x.name, x.specialty, x.degrees, x.facility_name, x.chamber, x.area),
        raw: x,
      }));
    if (v === 'test')
      return d.tests.map((x) => {
        const f = facById.get(x.facility_id);
        return { id: x.id, title: x.test_name, subs: [f?.name ?? ''], price: priceLabel(x.price_min, x.price_max, bnNum), at: x.verified_at ?? null, div: f?.division_id ?? null, dist: f?.district_id ?? null, area: f?.area ?? null, hay: hay(x.test_name, f?.name), raw: x };
      });
    return d.facilities
      .filter((f) => f.kind === 'pharmacy')
      .map((f) => ({ id: f.id, title: f.name, subs: [[f.address, f.district_name].filter(Boolean).join(' · ')], at: f.verified_at ?? null, div: f.division_id ?? null, dist: f.district_id ?? null, area: f.area ?? null, hay: hay(f.name, f.address, f.area, f.district_name), raw: f }));
  }
  /** What the buttons on my own rows do (a pharmacy of mine is a প্রতিষ্ঠান row, so those open the প্রতিষ্ঠান form). */
  function mineHandlers(v: 'doctor' | 'test' | 'pharmacy') {
    const entity: Entity = v === 'pharmacy' ? 'facility' : v;
    const toPharmacy = () => {
      if (v === 'pharmacy') switchList('facility', 'pharmacy');
    };
    const form = (raw: unknown): Row => {
      const e: Row = { ...EMPTY[entity], ...(raw as Row) };
      for (const k of Object.keys(e)) if (e[k] === null) e[k] = '';
      return e;
    };
    return {
      view: (raw: unknown) => {
        toPharmacy();
        setViewing(raw as Row);
      },
      edit: (raw: unknown) => {
        // an imported doctor is edited with the doctor form too
        toPharmacy();
        setEditing(form(raw));
        setMsg(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
      verify: (raw: unknown) => run({ action: 'verify', entity, id: (raw as Row).id }, 'আজ যাচাই করা হিসেবে চিহ্নিত হয়েছে'),
      remove: (raw: unknown, title: string) => remove(entity, (raw as Row).id, title),
    };
  }

  const set = (k: string, v: unknown) => setEditing((e) => (e ? { ...e, [k]: v } : e));
  const val = (k: string) => (editing?.[k] ?? '') as string | number;

  return (
    <div className="space-y-4">
      {/* ---------- section tiles ---------- */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6" role="tablist" aria-label="স্বাস্থ্য সেবার অংশ" data-testid="admin-health-tabs">
        {tabs.map((t) => {
          const on = view === t.id && (t.id !== 'facility' || (t.kind ?? 'all') === fKind);
          const alert = t.id === 'feedback' && t.n > 0;
          return (
            <button
              key={t.kind ?? t.id}
              role="tab"
              aria-selected={on}
              onClick={() => {
                switchList(t.id, t.kind ?? 'all');
                setEditing(null);
                setMsg(null);
              }}
              className={`flex min-h-[4.5rem] min-w-0 flex-col justify-between rounded-2xl border p-3 text-left transition ${
                on ? 'border-transparent btn-gradient text-white shadow-md' : alert ? 'border-red-500/40 bg-red-500/10 text-ink' : 'border-line bg-surface text-ink hover:border-line-strong'
              }`}
            >
              <span className={`truncate text-xs font-bold ${on ? 'text-white/90' : 'text-ink-soft'}`}>{t.label}</span>
              <span className="mt-1 text-xl font-bold leading-none">{bnNum(t.n)}</span>
              {t.id === 'facility' && (data?.registry_total ?? 0) > 0 && (
                <span className={`mt-1 truncate text-[10px] font-semibold ${on ? 'text-white/80' : 'text-ink-soft'}`}>
                  ✓ {bnNum(data?.facilities.length ?? 0)} যাচাই · 🗂️ {bnNum(data?.registry_total ?? 0)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* help + import, folded away until needed */}
      {!editing && (
        <div className="grid gap-2 sm:grid-cols-2">
          <details className="group rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-xs leading-relaxed text-ink-soft" data-testid="admin-health-help">
            <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-2 font-bold text-ink">
              ℹ️ কীভাবে কাজ করে
              <span className="text-ink-soft transition group-open:rotate-180" aria-hidden>⌄</span>
            </summary>
            <div className="mt-2 space-y-1.5">
              <p>🩺 এখানে যা যোগ করবেন তা <b>/health</b> পেজে সবাই দেখবে। শুধু নিজে যাচাই করা তথ্য দিন।</p>
              <p>✓ সংরক্ষণ করলে বা “যাচাই” চাপলে “শেষ যাচাই” আজকের তারিখ হয়। ৩০ দিনের পুরনো তথ্য হলুদ দেখায় — ফোন করে মিলিয়ে নিন।</p>
              {regMode && (
                <p data-testid="admin-health-merged-note">
                  🗂️ তালিকায় যাচাই করা {bnNum(data?.facilities.length ?? 0)}টি আগে, তারপর সরকারি DGHS রেজিস্ট্রির {bnNum(data?.registry_total ?? 0)}টি। রেজিস্ট্রির কোনোটা মিলিয়ে “যাচাই” চাপলে বা এডিট করে সংরক্ষণ করলে সেটা যাচাই করা হয়ে যায়।
                </p>
              )}
            </div>
          </details>
          {view === 'doctor' && !data?.needs_sql && (
            <details className="group rounded-2xl border border-line bg-surface px-3.5 py-2.5" data-testid="admin-doctor-import-fold">
              <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-2 text-xs font-bold text-ink">
                📥 ডাক্তার তালিকা ইমপোর্ট (CSV){data?.doctor_list_total ? ` · এখন ${bnNum(data.doctor_list_total)} জন` : ''}
                <span className="text-ink-soft transition group-open:rotate-180" aria-hidden>⌄</span>
              </summary>
              <div className="mt-2 [&>div]:border-0 [&>div]:bg-transparent [&>div]:p-0">
                <AdminRegistryImport kind="doctor" onDone={() => load()} />
              </div>
            </details>
          )}
          {view === 'facility' && !data?.needs_sql && (
            <details className="group rounded-2xl border border-line bg-surface px-3.5 py-2.5" data-testid="admin-health-import-fold">
              <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-2 text-xs font-bold text-ink">
                📥 DGHS রেজিস্ট্রি ইমপোর্ট (CSV)
                <span className="text-ink-soft transition group-open:rotate-180" aria-hidden>⌄</span>
              </summary>
              <div className="mt-2 [&>div]:border-0 [&>div]:bg-transparent [&>div]:p-0">
                <AdminRegistryImport onDone={() => setRegTick((t) => t + 1)} />
              </div>
            </details>
          )}
        </div>
      )}
      {data?.needs_sql && (
        <p className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm font-semibold text-ink">
          ⚠️ ডাটাবেসে স্বাস্থ্য সেবার টেবিল নেই — Supabase SQL Editor-এ <b>supabase/schema-v25-health.sql</b> চালান, তারপর এই পেজ রিফ্রেশ করুন।
        </p>
      )}

      {data?.needs_v28_sql && (
        <p className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm font-semibold text-ink">
          ⚠️ ম্যাপের লিংক ও ডাক্তারের ছবি সংরক্ষণ করতে Supabase SQL Editor-এ <b>supabase/schema-v28-health-map-photo.sql</b> চালান। তার আগ পর্যন্ত বাকি তথ্য ঠিকমতো সংরক্ষণ হবে।
        </p>
      )}
      {data?.needs_area_sql && (
        <p className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm font-semibold text-ink">
          ⚠️ এরিয়া সংরক্ষণ করতে Supabase SQL Editor-এ <b>supabase/schema-v27-health-area.sql</b> চালান। তার আগ পর্যন্ত বাকি সব তথ্য ঠিকমতো সংরক্ষণ হবে, শুধু এরিয়া বাদ যাবে।
        </p>
      )}

      {msg && <p className={`text-sm font-semibold ${msg.ok ? 'text-emerald-300' : 'text-red-300'}`}>{msg.text}</p>}

      {/* ---------- form ---------- */}
      {editing && view !== 'feedback' && (
        <div className="space-y-3 rounded-2xl border border-line bg-surface p-4">
          <p className="font-bold text-ink">
            {editing.id ? 'এডিট করুন' : 'নতুন যোগ করুন'} — {view === 'facility' ? 'প্রতিষ্ঠান' : view === 'doctor' ? 'ডাক্তার' : 'টেস্টের দাম'}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {view === 'facility' && (
              <>
                <Field label="ধরন">
                  <Dropdown compact label="ধরন" value={String(val('kind'))} onChange={(v) => set('kind', v)} options={FACILITY_KINDS.map((k) => ({ value: k.key, label: `${k.emoji} ${k.label}` }))} />
                </Field>
                <Field label="নাম *">
                  <input className={inputCls} value={val('name')} onChange={(e) => set('name', e.target.value)} maxLength={150} placeholder="যেমন: … জেনারেল হাসপাতাল" />
                </Field>
                <Field label="ফোন (একাধিক হলে কমা দিন)">
                  <input className={inputCls} value={val('phone')} onChange={(e) => set('phone', e.target.value)} inputMode="tel" maxLength={60} />
                </Field>
                <GeoFields
                  key={`geo-${editing.id}`}
                  districts={districts}
                  divisions={divisions}
                  districtId={val('district_id')}
                  onDistrict={(v) => setEditing((e) => (e ? { ...e, district_id: v, area: '' } : e))}
                  area={String(val('area'))}
                  onArea={(v) => set('area', v)}
                  areaSuggestions={areasIn(val('district_id'))}
                />
                <Field label="ঠিকানা (রাস্তা, মোড় বা বাজার — লিখলে আনুমানিক এলাকার আগে এটাই দেখাবে)" wide>
                  <input className={inputCls} value={val('address')} onChange={(e) => set('address', e.target.value)} maxLength={250} />
                </Field>
                <Field label="গুগল ম্যাপ লিংক (ঐচ্ছিক — সঠিক লোকেশনের জন্য)" wide>
                  <input
                    className={inputCls}
                    aria-label="গুগল ম্যাপ লিংক"
                    value={val('map_url')}
                    onChange={(e) => set('map_url', e.target.value.trim())}
                    maxLength={500}
                    inputMode="url"
                    placeholder="https://maps.app.goo.gl/…"
                  />
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                    Google Maps-এ জায়গাটা খুলে <b>Share → Copy link</b> করে এখানে পেস্ট করুন। না দিলে নাম ও ঠিকানা দিয়ে খোঁজা হবে।{' '}
                    {String(val('name')).trim() && (
                      <a
                        href={mapOpenUrl({ name: String(val('name')), address: String(val('address')), area: String(val('area')), district_name: districts.find((d) => String(d.id) === String(val('district_id')))?.name_bn, map_url: String(val('map_url')) })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold text-brand underline underline-offset-2"
                      >
                        🗺️ ম্যাপে দেখে নিন
                      </a>
                    )}
                  </p>
                </Field>
                <Field label="বিভাগ / সেবা (কমা দিয়ে)" wide>
                  <input className={inputCls} value={val('departments')} onChange={(e) => set('departments', e.target.value)} maxLength={400} placeholder="জরুরি বিভাগ, মেডিসিন, শিশু, গাইনি…" />
                </Field>
                <Field label="অন্যান্য তথ্য" wide>
                  <input className={inputCls} value={val('notes')} onChange={(e) => set('notes', e.target.value)} maxLength={400} placeholder="যেমন: আইসিইউ আছে, এসি অ্যাম্বুলেন্স…" />
                </Field>
                <div className="flex flex-wrap gap-2 sm:col-span-2">
                  <Toggle on={!!editing.is_24h} onClick={() => set('is_24h', !editing.is_24h)} label="২৪ ঘণ্টা খোলা" />
                  <Toggle on={!!editing.open_night} onClick={() => set('open_night', !editing.open_night)} label="🌙 রাতে খোলা" />
                </div>
                <div className="sm:col-span-2">
                  <span className={labelCls}>মালিকানা</span>
                  <div className="grid grid-cols-2 gap-2 sm:flex" role="radiogroup" aria-label="মালিকানা">
                    {[
                      { v: true, label: '🏛️ সরকারি' },
                      { v: false, label: '🏢 বেসরকারি' },
                    ].map((o) => (
                      <button
                        key={o.label}
                        type="button"
                        role="radio"
                        aria-checked={!!editing.govt === o.v}
                        onClick={() => set('govt', o.v)}
                        className={`min-h-11 rounded-xl border px-4 text-sm font-bold transition ${
                          !!editing.govt === o.v ? 'border-transparent bg-brand text-white' : 'border-line bg-surface text-ink-soft'
                        }`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-xs text-ink-soft">ক্লিনিক বা ডায়াগনস্টিক হলে উপরের “ধরন” থেকে বাছুন। পেজে ফিল্টার: সরকারি · বেসরকারি · ক্লিনিক · ডায়াগনস্টিক।</p>
                </div>
              </>
            )}
            {view === 'doctor' && (
              <>
                <PhotoField value={String(val('photo_url'))} onChange={(v) => set('photo_url', v)} />
                <Field label="ডাক্তারের নাম *">
                  <input className={inputCls} value={val('name')} onChange={(e) => set('name', e.target.value)} maxLength={120} placeholder="ডা. …" />
                </Field>
                <Field label="বিশেষজ্ঞতা">
                  <SuggestInput label="বিশেষজ্ঞতা" value={String(val('specialty'))} onChange={(v) => set('specialty', v)} maxLength={80} suggestions={[...SPECIALTIES]} />
                </Field>
                <Field label="ডিগ্রি" wide>
                  <input className={inputCls} value={val('degrees')} onChange={(e) => set('degrees', e.target.value)} maxLength={200} placeholder="এমবিবিএস, এফসিপিএস…" />
                </Field>
                <Field label="চেম্বার (তালিকা থেকে)">
                  <Dropdown
                    compact
                    label="চেম্বার"
                    value={String(val('facility_id'))}
                    onChange={(v) => set('facility_id', v)}
                    options={[{ value: '', label: '— তালিকায় নেই —' }, ...(data?.facilities ?? []).filter((f) => f.kind !== 'ambulance' && f.kind !== 'pharmacy').map((f) => ({ value: String(f.id), label: f.name }))]}
                  />
                </Field>
                <Field label="অথবা চেম্বারের ঠিকানা লিখুন">
                  <input className={inputCls} value={val('chamber')} onChange={(e) => set('chamber', e.target.value)} maxLength={250} />
                </Field>
                <Field label="কোন দিন বসেন">
                  <input className={inputCls} value={val('days')} onChange={(e) => set('days', e.target.value)} maxLength={120} placeholder="শনি–বৃহস্পতি" />
                </Field>
                <Field label="সময়">
                  <input className={inputCls} value={val('time_text')} onChange={(e) => set('time_text', e.target.value)} maxLength={120} placeholder="বিকাল ৪টা–রাত ৯টা" />
                </Field>
                <Field label="ফি (সর্বনিম্ন, টাকা)">
                  <input className={inputCls} type="number" min={0} value={val('fee_min')} onChange={(e) => set('fee_min', e.target.value)} />
                </Field>
                <Field label="ফি (সর্বোচ্চ, ঐচ্ছিক)">
                  <input className={inputCls} type="number" min={0} value={val('fee_max')} onChange={(e) => set('fee_max', e.target.value)} />
                </Field>
                <Field label="সিরিয়ালের নম্বর">
                  <input className={inputCls} value={val('serial_phone')} onChange={(e) => set('serial_phone', e.target.value)} inputMode="tel" maxLength={60} />
                </Field>
                <GeoFields key={`geo-${editing.id}`} districts={districts} divisions={divisions} districtId={val('district_id')} onDistrict={(v) => set('district_id', v)} />
                <p className="text-xs text-ink-soft sm:col-span-2">তালিকার চেম্বার বাছলে জেলা ও এরিয়া সেই হাসপাতাল থেকেই নেওয়া হয় — এখানে কিছু না দিলেও চলবে।</p>
              </>
            )}
            {view === 'test' && (
              <>
                <Field label="কোন সেন্টার / হাসপাতাল *">
                  <Dropdown
                    compact
                    label="কোন সেন্টার / হাসপাতাল"
                    value={String(val('facility_id'))}
                    onChange={(v) => set('facility_id', v)}
                    options={[{ value: '', label: '— বেছে নিন —' }, ...(data?.facilities ?? []).filter((f) => ['hospital', 'clinic', 'diagnostic'].includes(f.kind)).map((f) => ({ value: String(f.id), label: f.name }))]}
                  />
                </Field>
                <Field label="টেস্টের নাম *">
                  <SuggestInput label="টেস্টের নাম" value={String(val('test_name'))} onChange={(v) => set('test_name', v)} maxLength={120} suggestions={[...COMMON_TESTS]} />
                </Field>
                <Field label="দাম (সর্বনিম্ন, টাকা) *">
                  <input className={inputCls} type="number" min={0} value={val('price_min')} onChange={(e) => set('price_min', e.target.value)} />
                </Field>
                <Field label="দাম (সর্বোচ্চ, ঐচ্ছিক)">
                  <input className={inputCls} type="number" min={0} value={val('price_max')} onChange={(e) => set('price_max', e.target.value)} />
                </Field>
                <p className="text-xs text-ink-soft sm:col-span-2">একই টেস্টের নাম সব সেন্টারে হুবহু এক রাখুন (যেমন “CBC”), তাহলে পেজে পাশাপাশি তুলনা দেখাবে।</p>
              </>
            )}
          </div>
          <div className="flex gap-2">
            <button onClick={save} disabled={busy} className="btn-gradient min-h-11 flex-1 rounded-xl text-sm font-bold text-white disabled:opacity-50">
              {busy ? 'সংরক্ষণ হচ্ছে…' : 'সংরক্ষণ করুন'}
            </button>
            <button onClick={() => setEditing(null)} className={`${BTN_CANCEL} min-h-11 rounded-xl px-5 text-sm`}>
              বাতিল
            </button>
          </div>
        </div>
      )}

      {view === 'feedback' && <p className="text-sm font-bold text-ink">⚠️ ভিজিটরদের “তথ্য ভুল?” রিপোর্ট</p>}
      {view === 'facility' && !editing && (
        <div className="space-y-2 rounded-2xl border border-line bg-surface p-2.5 sm:p-3" data-testid="admin-health-toolbar">
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
                <circle cx="11" cy="11" r="7" />
                <path strokeLinecap="round" d="m20 20-3.5-3.5" />
              </svg>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="খুঁজুন — বাংলা / English" className={`${inputCls} min-h-11 pl-9`} aria-label="খুঁজুন" />
            </div>
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              data-testid="admin-health-filter-toggle"
              className={`flex min-h-11 shrink-0 items-center gap-1 rounded-xl border px-3 text-sm font-bold transition sm:hidden ${showFilters || filterCount ? 'border-brand/40 bg-brand/10 text-ink' : 'border-line text-ink-soft'}`}
            >
              ⚙️ <span className="hidden min-[400px]:inline">ফিল্টার</span>
              {filterCount > 0 && <span className="rounded-full bg-brand px-1.5 text-[11px] text-white">{bnNum(filterCount)}</span>}
            </button>
            <button
              type="button"
              aria-label="নতুন যোগ করুন"
              onClick={() => {
                setEditing({ ...EMPTY[view] });
                setMsg(null);
              }}
              className="btn-gradient flex min-h-11 shrink-0 items-center rounded-xl px-3.5 text-sm font-bold text-white"
            >
              +<span className="ml-1 hidden min-[400px]:inline">নতুন</span>
            </button>
          </div>
          <div className={`${showFilters ? 'grid' : 'hidden'} grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center`} data-testid="admin-health-area">
            <Dropdown
              compact
              label="বিভাগ"
              className="min-w-0 sm:w-56"
              value={String(fDiv)}
              onChange={(v) => {
                setFDiv(v === 'all' ? 'all' : Number(v));
                setFDist('all');
                setFArea('all');
                setFUnion('all');
              }}
              options={[
                { value: 'all', label: regMode ? 'সব বিভাগ' : `সব বিভাগ (${bnNum(geoRows.length)})` },
                ...(regMode
                  ? divisions.map((d) => ({ value: String(d.id), label: d.name_bn }))
                  : divisions.filter((d) => divCount(d.id) > 0 || fDiv === d.id).map((d) => ({ value: String(d.id), label: `${d.name_bn} (${bnNum(divCount(d.id))})` }))),
              ]}
            />
            <Dropdown
              compact
              label="জেলা"
              className="min-w-0 sm:w-56"
              value={String(fDist)}
              onChange={(v) => {
                setFDist(v === 'all' ? 'all' : Number(v));
                setFArea('all');
                setFUnion('all');
              }}
              options={[
                { value: 'all', label: 'সব জেলা' },
                ...(regMode
                  ? districts.filter((d) => fDiv === 'all' || d.division_id === fDiv).map((d) => ({ value: String(d.id), label: d.name_bn }))
                  : shownDistricts.map((d) => ({ value: String(d.id), label: `${d.name_bn} (${bnNum(distCount(d.id))})` }))),
              ]}
            />
            <Dropdown
              compact
              label="এরিয়া"
              className={`${view === 'facility' ? '' : 'col-span-2 '}min-w-0 sm:col-span-1 sm:w-56`}
              value={fArea}
              disabled={regMode ? regAreas.length === 0 && areaOptions.length === 0 : areaOptions.length === 0}
              onChange={(v) => {
                setFArea(v);
                setFUnion('all');
              }}
              options={
                regMode
                  ? [{ value: 'all', label: regAreas.length || areaOptions.length ? 'সব এরিয়া' : fDist === 'all' ? 'আগে জেলা বাছুন' : 'এরিয়া দেওয়া নেই' }, ...[...new Set([...areaOptions.map(([a]) => a), ...regAreas])].sort((x, y) => x.localeCompare(y, 'bn')).map((a) => ({ value: a, label: a }))]
                  : [{ value: 'all', label: areaOptions.length ? 'সব এরিয়া' : 'এরিয়া দেওয়া নেই' }, ...areaOptions.map(([a, n]) => ({ value: a, label: `${a} (${bnNum(n)})` }))]
              }
            />
            {/* ইউনিয়ন sits beside এরিয়া (উপজেলা) on one row */}
            {view === 'facility' && (
              <Dropdown
                compact
                label="ইউনিয়ন"
                className="min-w-0 sm:w-56"
                value={fUnion}
                disabled={fArea === 'all' || unionOptions.length === 0}
                onChange={setFUnion}
                options={[
                  { value: 'all', label: fArea === 'all' ? 'আগে এরিয়া বাছুন' : unionOptions.length ? 'সব ইউনিয়ন' : 'ইউনিয়ন দেওয়া নেই' },
                  ...unionOptions.map((u) => ({ value: u, label: u })),
                ]}
              />
            )}
            {view === 'facility' && (
              <Dropdown
                compact
                label="ধরন ফিল্টার"
                className="col-span-2 min-w-0 sm:col-span-1 sm:w-48"
                value={fType}
                onChange={(v) => setFType(v as 'all' | FacilityType)}
                options={[
                  { value: 'all', label: 'সব ধরন' },
                  ...FACILITY_TYPES.map((t) => ({
                    value: t.key,
                    label: `${t.label} (${bnNum(regMode ? (reg?.type_counts?.[t.key] ?? 0) : (data?.facilities ?? []).filter((f) => inArea(f) && facilityType(f) === t.key).length)})`,
                  })),
                ]}
              />
            )}
            {areaActive && (
              <button
                onClick={() => {
                  setFDiv('all');
                  setFDist('all');
                  setFArea('all');
                  setFUnion('all');
                  setFType('all');
                }}
                className="col-span-2 min-h-10 rounded-xl px-3 text-sm font-bold text-brand underline underline-offset-2 sm:col-span-1"
              >
                ✕ ফিল্টার মুছুন
              </button>
            )}
            {noArea > 0 && !areaActive && !regMode && <span className="col-span-2 text-xs text-amber-300 sm:col-span-1">⚠️ {bnNum(noArea)}টির জেলা দেওয়া নেই</span>}
          </div>
        </div>
      )}

      {viewing && view !== 'feedback' && view !== 'pharmacy' && (
        <DetailModal
          title={view === 'facility' ? `${kindOf(String(viewing.kind)).emoji} ${viewing.name}` : view === 'doctor' ? String(viewing.name) : `${viewing.test_name}`}
          photo={view === 'doctor' ? String(viewing.photo_url || '') : ''}
          mapUrl={view === 'facility' && viewing.kind !== 'ambulance' ? mapOpenUrl(viewing as unknown as HealthFacility) : ''}
          rows={detailRows(view, viewing, facilityName)}
          onClose={() => setViewing(null)}
          onEdit={() => {
            const e: Row = { ...EMPTY[view], ...viewing };
            for (const k of Object.keys(e)) if (e[k] === null) e[k] = '';
            setViewing(null);
            setEditing(e);
            setMsg(null);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      {/* ---------- lists ---------- */}
      {data === null ? (
        <ListSkeleton rows={4} />
      ) : view === 'doctor' || view === 'test' || view === 'pharmacy' ? (
        <AdminHealthListed
          key={view}
          kind={view}
          total={view === 'doctor' ? (data.doctor_list_total ?? 0) : view === 'test' ? (data.test_list_total ?? 0) : (data.pharmacy_list_total ?? 0)}
          mine={mineItems(view, data)}
          districts={districts}
          divisions={divisions}
          refreshToken={ver}
          onChanged={() => load()}
          onNew={view === 'pharmacy' ? () => { switchList('facility', 'pharmacy'); setEditing({ ...EMPTY.facility, kind: 'pharmacy' }); setMsg(null); } : () => { setEditing({ ...EMPTY[view] }); setMsg(null); }}
          onMine={mineHandlers(view)}
        />
      ) : view === 'feedback' ? (
        data.feedback.length === 0 ? (
          <Empty text="কোনো রিপোর্ট নেই।" />
        ) : (
          <div className="space-y-2">
            {data.feedback.map((f) => (
              <div key={f.id} className={`rounded-2xl border p-3.5 ${f.resolved ? 'border-line bg-surface opacity-70' : 'border-amber-500/40 bg-amber-500/5'}`}>
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
                  <span className="font-bold text-ink">{f.target_label}</span>
                  <span>· {f.target_type === 'facility' ? 'প্রতিষ্ঠান' : f.target_type === 'doctor' ? 'ডাক্তার' : 'টেস্টের দাম'}</span>
                  <span>· {timeAgoBn(f.created_at)}</span>
                  {f.resolved && <span className="font-bold text-emerald-300">✓ সমাধান হয়েছে</span>}
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-sm text-ink">{f.message}</p>
                {f.contact && <p className="mt-1 text-xs text-ink-soft">যোগাযোগ: {f.contact}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button onClick={() => run({ action: 'feedback', id: f.id, resolved: !f.resolved }, 'আপডেট হয়েছে')} className={BTN_EDIT}>
                    {f.resolved ? 'আবার খুলুন' : '✓ সমাধান হয়েছে'}
                  </button>
                  <button
                    onClick={async () => {
                      if (await ask({ message: 'রিপোর্টটি মুছে যাবে।' })) run({ action: 'feedback_delete', id: f.id }, 'মুছে ফেলা হয়েছে');
                    }}
                    className={BTN_DELETE}
                  >
                    মুছুন
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : regMode ? (
        reg === null ? (
          <ListSkeleton rows={4} />
        ) : (
          <AdminList
            per={MERGED_PER}
            resetKey="registry"
            server={{
              page: regPage,
              pages: Math.ceil((vCount + reg.total) / MERGED_PER),
              total: vCount + reg.total,
              onPage: (p) => {
                setRegPage(p);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              },
            }}
            rows={[...vSlice, ...(regNeed > 0 ? reg.rows.slice(0, regNeed) : [])] as unknown as Row[]}
            title={(r) => `${kindOf(String(r.kind)).emoji} ${r.name}`}
            sub={(r) =>
              [registryTypeBn(String(r.registry_type ?? '')), r.govt ? 'সরকারি' : 'বেসরকারি', r.phone, [r.address || (r.approx_area ? `${String(r.approx_area)} (আনুমানিক)` : ''), r.union_bn ? `${String(r.union_bn)} ইউনিয়ন` : '', r.area, r.district_name].filter(Boolean).join(', ')].filter(Boolean).join(' · ')
            }
            onView={(r) => setViewing(r)}
            onVerify={(r) => run({ action: 'verify', entity: 'facility', id: r.id }, r.source === 'dghs_registry' ? 'যাচাই করা হয়েছে — এটি এখন তালিকার শুরুতে, যাচাই করা অংশে' : 'আজ যাচাই করা হিসেবে চিহ্নিত হয়েছে')}
            onEdit={(r) => {
              const e: Row = { ...EMPTY.facility, ...r };
              for (const k of Object.keys(e)) if (e[k] === null) e[k] = '';
              setEditing(e);
              setMsg(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onDelete={(r) => remove('facility', r.id, String(r.name))}
            busy={busy}
          />
        )
      ) : (
        <AdminList
          // 20 per page across all divisions, 15 once a বিভাগ or জেলা is picked
          per={areaActive ? 15 : 20}
          resetKey={`${view}|${q}|${fDiv}|${fDist}|${fArea}|${fUnion}|${fType}|${fKind}`}
          rows={
            (view === 'facility'
              ? data.facilities.filter((f) => inArea(f) && (fUnion === 'all' || (f.union_bn ?? '') === fUnion) && (fType === 'all' || facilityType(f) === fType) && (fKind === 'all' || f.kind === fKind) && match(f.name, f.address, f.area, f.district_name, f.departments, f.notes, f.phone))
              : view === 'doctor'
                ? data.doctors.filter((d) => inArea({ division_id: d.division_id, district_id: d.effective_district_id, area: d.area }) && match(d.name, d.specialty, d.degrees, d.facility_name, d.chamber))
                : data.tests.filter((t) => inArea(t) && match(t.test_name, t.facility_name))) as unknown as Row[]
          }
          title={(r) =>
            view === 'facility'
              ? `${kindOf(String(r.kind)).emoji} ${r.name}`
              : view === 'doctor'
                ? String(r.name)
                : `${r.test_name} — ${facilityName.get(Number(r.facility_id)) ?? ''}`
          }
          sub={(r) =>
            view === 'facility'
              ? [r.govt ? 'সরকারি' : 'বেসরকারি', r.phone, [r.area, r.district_name].filter(Boolean).join(', '), r.is_24h ? '২৪ ঘণ্টা' : '', r.open_night ? 'রাতে খোলা' : ''].filter(Boolean).join(' · ')
              : view === 'doctor'
                ? [r.specialty, r.facility_name || r.chamber, priceLabel(r.fee_min as number | null, r.fee_max as number | null, bnNum)].filter(Boolean).join(' · ')
                : priceLabel(r.price_min as number | null, r.price_max as number | null, bnNum)
          }
          onView={(r) => setViewing(r)}
          onVerify={(r) => run({ action: 'verify', entity: view, id: r.id }, 'আজ যাচাই করা হিসেবে চিহ্নিত হয়েছে')}
          onEdit={(r) => {
            const e: Row = { ...EMPTY[view], ...r };
            for (const k of Object.keys(e)) if (e[k] === null) e[k] = '';
            setEditing(e);
            setMsg(null);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onDelete={(r) => remove(view, r.id, String(r.name ?? r.test_name))}
          busy={busy}
        />
      )}
    </div>
  );
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={`block ${wide ? 'sm:col-span-2' : ''}`}>
      <span className={labelCls}>{label}</span>
      {children}
    </div>
  );
}

function Toggle({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${on ? 'border-transparent bg-emerald-500 text-white' : 'border-line bg-surface text-ink-soft'}`}
    >
      {on ? '✓ ' : ''}
      {label}
    </button>
  );
}

function GeoFields({
  districts,
  divisions,
  districtId,
  onDistrict,
  area,
  onArea,
  areaSuggestions = [],
}: {
  districts: { id: number; name_bn: string; division_id: number }[];
  divisions: { id: number; name_bn: string }[];
  districtId: string | number;
  onDistrict: (v: string) => void;
  area?: string;
  onArea?: (v: string) => void;
  areaSuggestions?: string[];
}) {
  const divOf = (id: string | number) => districts.find((d) => String(d.id) === String(id))?.division_id;
  const [div, setDiv] = useState<string>(() => String(divOf(districtId) ?? ''));
  // districts arrive after the form opens: fill the বিভাগ in once they do
  useEffect(() => {
    if (!div && districtId) {
      const d = divOf(districtId);
      if (d) setDiv(String(d));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [districts, districtId]);
  const [upazilas, setUpazilas] = useState<string[]>([]);
  useEffect(() => {
    if (!onArea || !districtId) {
      setUpazilas([]);
      return;
    }
    fetch(`/api/locations/upazilas?district_id=${districtId}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setUpazilas(Array.isArray(d) ? d.map((x: { name_bn: string }) => x.name_bn) : []))
      .catch(() => setUpazilas([]));
  }, [districtId, onArea]);
  const suggestions = [...new Set([...areaSuggestions, ...upazilas])];
  return (
    <>
      <Field label="বিভাগ">
        <Dropdown
          compact
          label="বিভাগ বেছে নিন"
          placeholder="— বিভাগ বেছে নিন —"
          value={div}
          onChange={(v) => {
            setDiv(v);
            onDistrict('');
          }}
          options={divisions.map((d) => ({ value: String(d.id), label: d.name_bn }))}
        />
      </Field>
      <Field label="জেলা">
        <Dropdown
          compact
          label="জেলা বেছে নিন"
          placeholder={div ? '— জেলা বেছে নিন —' : 'আগে বিভাগ বাছুন'}
          disabled={!div}
          value={String(districtId ?? '')}
          onChange={onDistrict}
          options={districts.filter((d) => String(d.division_id) === div).map((d) => ({ value: String(d.id), label: d.name_bn }))}
        />
      </Field>
      {onArea && (
        <Field label="এরিয়া (থানা / এলাকা)" wide>
          <SuggestInput
            label="এরিয়া"
            value={area ?? ''}
            disabled={!districtId}
            onChange={onArea}
            maxLength={80}
            suggestions={suggestions}
            placeholder={districtId ? 'যেমন: ধানমন্ডি, শাহবাগ, চরপাড়া' : 'আগে জেলা বাছুন'}
          />
        </Field>
      )}
    </>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-ink-soft">{text}</p>;
}

function AdminList({
  rows,
  per,
  resetKey,
  title,
  sub,
  onView,
  onVerify,
  onEdit,
  onDelete,
  busy,
  server,
}: {
  /** Rows are one page already paged on the server. */
  server?: { page: number; pages: number; total: number; onPage: (p: number) => void };
  onView: (r: Row) => void;
  rows: Row[];
  per: number;
  resetKey: string;
  title: (r: Row) => string;
  sub: (r: Row) => string;
  onVerify: (r: Row) => void;
  onEdit: (r: Row) => void;
  onDelete: (r: Row) => void;
  busy: boolean;
}) {
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [resetKey, per]);
  if (rows.length === 0) return <Empty text={server ? 'খোঁজের সাথে মেলে এমন কিছু নেই।' : 'এখনো কিছু যোগ হয়নি — “+ নতুন যোগ করুন” চাপুন।'} />;
  const pg = server
    ? { rows, page: server.page, pages: server.pages, from: (server.page - 1) * per + 1, to: (server.page - 1) * per + rows.length }
    : paginate(rows, page, per);
  const total = server ? server.total : rows.length;
  return (
    <div className="space-y-2" data-testid="admin-health-list">
      <p className="text-xs font-semibold text-ink-soft">
        মোট {bnNum(total)}টি · দেখানো হচ্ছে {bnNum(pg.from)}–{bnNum(pg.to)} · প্রতি পেজে {bnNum(per)}টি
      </p>
      {pg.rows.map((r) => {
        const at = r.verified_at as string | null;
        const stale = !at || Date.now() - new Date(at).getTime() > STALE;
        return (
          <div key={r.id} className="rounded-2xl border border-line bg-surface p-3.5 transition hover:border-line-strong sm:flex sm:items-center sm:gap-4">
            <button type="button" onClick={() => onView(r)} className="block w-full min-w-0 text-left sm:flex-1" aria-label="বিস্তারিত দেখুন" data-testid="admin-health-row">
              <span className="mb-1.5 flex flex-wrap items-center gap-1.5">
                {r.source === 'dghs_registry' ? (
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300">🗂️ রেজিস্ট্রি</span>
                ) : at ? (
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">✓ যাচাই করা</span>
                ) : (
                  <span className="rounded-full bg-overlay px-2 py-0.5 text-[11px] font-bold text-ink-soft">হাতে যোগ করা</span>
                )}
                <span className={`text-[11px] ${stale && at ? 'font-semibold text-amber-300' : 'text-ink-soft'}`}>
                  {at ? `শেষ যাচাই: ${timeAgoBn(at)}${stale ? ' — আবার মিলিয়ে নিন' : ''}` : ''}
                </span>
                {r.is_demo ? <span className="text-[11px] font-semibold text-amber-300">(নমুনা)</span> : null}
              </span>
              <span className="line-clamp-2 block text-[15px] font-bold leading-snug text-ink">{title(r)}</span>
              {sub(r) && <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-ink-soft">{sub(r)}</span>}
            </button>
            <div className="mt-3 grid grid-cols-4 gap-1.5 sm:mt-0 sm:flex sm:shrink-0">
              <button onClick={() => onView(r)} className="flex min-h-10 items-center justify-center rounded-xl bg-overlay px-2 text-xs font-bold text-ink sm:px-3">
                বিস্তারিত
              </button>
              <button onClick={() => onVerify(r)} disabled={busy} className="flex min-h-10 items-center justify-center rounded-xl bg-sky-500/15 px-2 text-xs font-bold text-sky-300 ring-1 ring-inset ring-sky-500/25 disabled:opacity-50 sm:px-3">
                ✓ যাচাই
              </button>
              <button onClick={() => onEdit(r)} className={`${BTN_EDIT} flex min-h-10 items-center justify-center !rounded-xl !px-2 sm:!px-3`}>
                এডিট
              </button>
              <button onClick={() => onDelete(r)} className={`${BTN_DELETE} flex min-h-10 items-center justify-center !rounded-xl !px-2 sm:!px-3`}>
                মুছুন
              </button>
            </div>
          </div>
        );
      })}
      <Pager page={pg.page} pages={pg.pages} onPage={server ? server.onPage : (p) => { setPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }); }} testId="admin-health-pager" />
    </div>
  );
}

/** Every field of a row, labelled, for the "বিস্তারিত" popup. */
function detailRows(view: Entity, r: Row, facilityName: Map<number, string>): [string, string][] {
  const t = (v: unknown) => (v == null ? '' : String(v)).trim();
  const yes = (v: unknown) => (v ? 'হ্যাঁ' : 'না');
  const at = r.verified_at ? `${new Date(String(r.verified_at)).toLocaleDateString('bn-BD')} (${timeAgoBn(String(r.verified_at))})` : '';
  const list: [string, string][] =
    view === 'facility'
      ? [
          ['ধরন', kindOf(String(r.kind)).label],
          ['মালিকানা', r.govt ? 'সরকারি' : 'বেসরকারি'],
          ['ফোন', t(r.phone)],
          ['বিভাগ', t(r.division_name)],
          ['জেলা', t(r.district_name)],
          ['এরিয়া', t(r.area)],
          ['ইউনিয়ন', t(r.union_bn)],
          ['ঠিকানা', t(r.address)],
          ['আনুমানিক এলাকা (OpenStreetMap)', t(r.approx_area)],
          ['গুগল ম্যাপ লিংক', t(r.map_url)],
          ['বিভাগ / সেবা', t(r.departments)],
          ['অন্যান্য তথ্য', t(r.notes)],
          ['২৪ ঘণ্টা খোলা', yes(r.is_24h)],
          ['রাতে খোলা', yes(r.open_night)],
          ['শেষ যাচাই', at],
        ]
      : view === 'doctor'
        ? [
            ['বিশেষজ্ঞতা', t(r.specialty)],
            ['ডিগ্রি', t(r.degrees)],
            ['চেম্বার', t(r.facility_name) || t(r.chamber)],
            ['চেম্বারের ঠিকানা', r.facility_name ? t(r.chamber) : ''],
            ['বিভাগ', t(r.division_name)],
            ['জেলা', t(r.district_name)],
            ['এরিয়া', t(r.area)],
            ['কোন দিন', t(r.days)],
            ['সময়', t(r.time_text)],
            ['ফি', priceLabel(r.fee_min as number | null, r.fee_max as number | null, bnNum)],
            ['সিরিয়ালের নম্বর', t(r.serial_phone)],
            ['শেষ যাচাই', at],
          ]
        : [
            ['সেন্টার / হাসপাতাল', facilityName.get(Number(r.facility_id)) ?? ''],
            ['দাম', priceLabel(r.price_min as number | null, r.price_max as number | null, bnNum)],
            ['এরিয়া', t(r.area)],
            ['শেষ যাচাই', at],
          ];
  return list.map(([k, v]) => [k, v || '—']);
}

function DetailModal({
  title,
  rows,
  photo,
  mapUrl,
  onClose,
  onEdit,
}: {
  title: string;
  rows: [string, string][];
  photo: string;
  mapUrl: string;
  onClose: () => void;
  onEdit: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title} data-testid="admin-health-detail">
      <button type="button" aria-label="বন্ধ করুন" onClick={onClose} className="absolute inset-0 bg-black/55" />
      <div className="relative flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-surface shadow-2xl sm:rounded-3xl">
        <div className="flex items-start gap-3 border-b border-line p-4">
          {photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover ring-1 ring-line" />
          )}
          <p className="min-w-0 flex-1 break-words font-bold leading-snug text-ink">{title}</p>
          <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-overlay text-ink">✕</button>
        </div>
        <dl className="flex-1 divide-y divide-line overflow-y-auto px-4">
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] gap-3 py-2.5 text-sm">
              <dt className="font-semibold text-ink-soft">{k}</dt>
              <dd className="min-w-0 whitespace-pre-wrap break-words text-ink">
                {/^https?:\/\//.test(v) ? (
                  <a href={v} target="_blank" rel="noopener noreferrer" className="break-all text-brand underline">
                    {v}
                  </a>
                ) : (
                  v
                )}
              </dd>
            </div>
          ))}
        </dl>
        <div className="flex gap-2 border-t border-line p-4">
          {mapUrl && (
            <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="flex min-h-11 flex-1 items-center justify-center rounded-xl bg-emerald-500/15 px-3 text-sm font-bold text-emerald-300">
              🗺️ ম্যাপে দেখুন
            </a>
          )}
          <button type="button" onClick={onEdit} className={`${BTN_EDIT} min-h-11 flex-1 rounded-xl text-sm`}>
            এডিট করুন
          </button>
        </div>
      </div>
    </div>
  );
}

/** Square-crop and shrink a doctor photo in the browser (400px JPEG). */
async function squarePhoto(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 400;
  canvas.getContext('2d')!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 400, 400);
  let q = 0.85;
  let url = canvas.toDataURL('image/jpeg', q);
  while (url.length > 150_000 && q > 0.4) {
    q -= 0.1;
    url = canvas.toDataURL('image/jpeg', q);
  }
  return url;
}

function PhotoField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function pick(f: File | undefined) {
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      setErr('শুধু ছবি দেওয়া যাবে');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const small = await squarePhoto(f);
      // file storage first (a short link); otherwise keep the small copy itself
      const blob = await (await fetch(small)).blob();
      const fd = new FormData();
      fd.append('files', new File([blob], 'doctor.jpg', { type: 'image/jpeg' }));
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const d = await res.json().catch(() => ({}));
      const url: string | undefined = res.ok && Array.isArray(d.urls) ? d.urls[0] : undefined;
      onChange(url && url.startsWith('https://') ? url : small);
    } catch {
      setErr('ছবিটি পড়া যায়নি');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="sm:col-span-2">
      <span className={labelCls}>ডাক্তারের ছবি (ঐচ্ছিক)</span>
      <div className="flex items-center gap-3">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover ring-1 ring-line" data-testid="admin-doctor-photo" />
        ) : (
          <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-overlay text-2xl" aria-hidden>👨‍⚕️</span>
        )}
        <div className="flex flex-wrap gap-2">
          <label className={`${BTN_EDIT} inline-flex min-h-10 cursor-pointer items-center rounded-xl px-4 text-sm ${busy ? 'opacity-60' : ''}`}>
            {busy ? 'আপলোড হচ্ছে…' : value ? 'ছবি বদলান' : '📷 ছবি দিন'}
            <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => pick(e.target.files?.[0])} data-testid="admin-doctor-photo-input" />
          </label>
          {value && (
            <button type="button" onClick={() => onChange('')} className={`${BTN_DELETE} min-h-10 rounded-xl px-4 text-sm`}>
              ছবি সরান
            </button>
          )}
        </div>
      </div>
      <p className="mt-1.5 text-xs text-ink-soft">শুধু অনুমতি আছে বা প্রকাশ্যে পাওয়া ছবি দিন। ছবিটি চারকোনা করে ছোট করা হবে।</p>
      {err && <p className="mt-1 text-xs font-semibold text-red-300">{err}</p>}
    </div>
  );
}
