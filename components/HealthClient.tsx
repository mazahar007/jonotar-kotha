'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import ScrollRow from './ScrollRow';
import { createPortal } from 'react-dom';
import Dropdown from './Dropdown';
import HealthMap from './health/HealthMap';
import TestCompare from './health/TestCompare';
import { makeMatcher } from '@/lib/search-match';
import { MAX_OFFSET, MIN_QUERY } from '@/lib/list-query';
import { specialtyGroup } from '@/lib/specialty';
import Pager, { paginate } from '@/components/Pager';
import { useRouter, useSearchParams } from 'next/navigation';
import BottomNav from '@/components/BottomNav';
import SectionHeader from '@/components/SectionHeader';
import { IconAlert, IconCheck, IconClock, IconHeart, IconPhone, IconPin, IconX } from '@/components/icons';
import { bnNum, timeAgoBn } from '@/lib/time';
import {
  COMMON_TESTS,
  kindOf,
  priceLabel,
  type HealthData,
  type HealthDoctor,
  type HealthFacility,
  type HealthTarget,
  type HealthTest, FACILITY_TYPES, mapEmbedUrl, mapOpenUrl, facilityType, type FacilityType,
  type RegistryPage, isRegistry, registryTypeBn, facilityPlace,
  type DoctorListPage, isListedDoctor, type DoctorFacility,
  type TestPricePage, type ListedTest, type PharmacyPage, type ListedPharmacy,
} from '@/lib/health-types';

type Tab = 'hospitals' | 'doctors' | 'tests' | 'pharmacy' | 'ambulance';
const TABS: { id: Tab; label: string; short: string; emoji: string }[] = [
  { id: 'hospitals', label: 'হাসপাতাল ও ক্লিনিক', short: 'হাসপাতাল', emoji: '🏥' },
  { id: 'doctors', label: 'ডাক্তারের চেম্বার', short: 'ডাক্তার', emoji: '👨‍⚕️' },
  { id: 'tests', label: 'টেস্টের খরচ', short: 'টেস্ট', emoji: '🧪' },
  { id: 'pharmacy', label: 'ফার্মেসি', short: 'ফার্মেসি', emoji: '💊' },
  { id: 'ambulance', label: 'অ্যাম্বুলেন্স', short: 'অ্যাম্বুলেন্স', emoji: '🚑' },
];

const STALE_DAYS = 30;

/**
 * স্বাস্থ্য সেবা — hospitals & clinics, doctors' chambers, test prices
 * compared across centres, pharmacies (open at night) and ambulances.
 * Every entry shows when it was last checked and has a "তথ্য ভুল?" button.
 */
type HealthLoc = { division: 'all' | number; district: 'all' | number; area: string; union: string };
const NO_LOC: HealthLoc = { division: 'all', district: 'all', area: 'all', union: 'all' };
/** per-tab area choice, remembered in this browser (v2: one entry per tab) */
const LOC_KEY = 'jk_health_area_v2';

export default function HealthClient() {
  const PER_PAGE = usePerPage();
  const router = useRouter();
  const params = useSearchParams();
  const initial = (params.get('tab') as Tab) || 'hospitals';
  const [tab, setTab] = useState<Tab>(TABS.some((t) => t.id === initial) ? initial : 'hospitals');
  const [data, setData] = useState<HealthData | null>(null);
  const [q, setQ] = useState('');
  // বিভাগ → জেলা filter ('all' or the id). Remembered on this phone.
  // Each tab keeps its own বিভাগ / জেলা / এরিয়া / ইউনিয়ন — picking one for হাসপাতাল does not change ডাক্তার or ফার্মেসি.
  const [locs, setLocs] = useState<Partial<Record<Tab, HealthLoc>>>({});
  const { division, district, area, union } = locs[tab] ?? NO_LOC;
  const [specialty, setSpecialty] = useState('all');
  // ডাক্তার: by the kind of place and by one place
  const [dType, setDType] = useState<'all' | FacilityType>('all');
  const [dFacility, setDFacility] = useState<'all' | number>('all');
  const [testName, setTestName] = useState('');
  const [nightOnly, setNightOnly] = useState(false);
  const [ftype, setFtype] = useState<'all' | FacilityType>('all');
  const [report, setReport] = useState<{ type: HealthTarget; id: number; label: string } | null>(null);
  // 15 per page; any change of tab, area or search starts again at page 1.
  const [page, setPage] = useState(1);
  const [areaOpen, setAreaOpen] = useState(false);
  const listTop = useRef<HTMLDivElement | null>(null);
  function turnPage(p: number) {
    setPage(p);
    requestAnimationFrame(() => {
      const el = listTop.current;
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 110, behavior: 'smooth' });
    });
  }

  useEffect(() => {
    fetch('/api/health-services', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d ?? { facilities: [], doctors: [], tests: [] }))
      .catch(() => setData({ facilities: [], doctors: [], tests: [] }));
  }, []);

  function go(t: Tab) {
    setTab(t);
    setQ('');
    const url = new URL(window.location.href);
    url.searchParams.set('tab', t);
    router.replace(url.pathname + url.search, { scroll: false });
  }

  const query = q.trim().toLowerCase();
  // Bangla, English or Banglish keywords ("dhaka medical" → ঢাকা মেডিকেল)
  const matches = useMemo(() => makeMatcher(q), [q]);
  const has = (hay: (string | null | undefined)[], _q?: string) => matches(hay);
  // Options come only from places that actually have entries.
  const places = useMemo(() => {
    const divs = new Map<number, string>();
    const dists = new Map<number, { name: string; division_id: number }>();
    const add = (did: number | null | undefined, dname: string | null | undefined, vid: number | null | undefined, vname: string | null | undefined) => {
      if (vid && vname) divs.set(vid, vname);
      if (did && dname && vid) dists.set(did, { name: dname, division_id: vid });
    };
    for (const f of data?.facilities ?? []) add(f.district_id, f.district_name, f.division_id, f.division_name);
    for (const d of data?.doctors ?? []) add(d.effective_district_id, d.district_name, d.division_id, d.division_name);
    // the DGHS registry covers the whole country: every বিভাগ / জেলা can be picked
    for (const v of data?.geo?.divisions ?? []) divs.set(v.id, v.name);
    for (const d of data?.geo?.districts ?? []) dists.set(d.id, { name: d.name, division_id: d.division_id });
    return {
      divisions: [...divs.entries()].sort((a, b) => a[1].localeCompare(b[1], 'bn')),
      districts: [...dists.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => a.name.localeCompare(b.name, 'bn')),
    };
  }, [data]);
  const districtOptions = places.districts.filter((d) => division === 'all' || d.division_id === division);
  const inDistrict = (divisionId?: number | null, districtId?: number | null) =>
    (division === 'all' || divisionId === division) && (district === 'all' || districtId === district);
  // এরিয়া options: areas of the entries inside the picked বিভাগ / জেলা
  const hasRegistry = (data?.registry_total ?? 0) > 0;
  const [regAreas, setRegAreas] = useState<string[]>([]);
  useEffect(() => {
    if (!hasRegistry || district === 'all') return setRegAreas([]);
    let live = true;
    fetch(`/api/health-services/registry?areas=1&district=${district}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && setRegAreas(Array.isArray(d?.areas) ? d.areas : []))
      .catch(() => live && setRegAreas([]));
    return () => {
      live = false;
    };
  }, [hasRegistry, district]);
  const areaOptions = useMemo(() => {
    const s = new Set<string>(regAreas);
    for (const f of data?.facilities ?? []) if (f.area && inDistrict(f.division_id, f.district_id)) s.add(f.area);
    for (const d of data?.doctors ?? []) if (d.area && inDistrict(d.division_id, d.effective_district_id)) s.add(d.area);
    return [...s].sort((a, b) => a.localeCompare(b, 'bn'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, division, district, regAreas]);
  // ইউনিয়ন options: unions inside the picked এরিয়া (registry places carry them)
  const [regUnions, setRegUnions] = useState<string[]>([]);
  useEffect(() => {
    if (!hasRegistry || district === 'all' || area === 'all') return setRegUnions([]);
    let live = true;
    fetch(`/api/health-services/registry?unions=1&district=${district}&area=${encodeURIComponent(area)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && setRegUnions(Array.isArray(d?.unions) ? d.unions : []))
      .catch(() => live && setRegUnions([]));
    return () => {
      live = false;
    };
  }, [hasRegistry, district, area]);
  const unionOptions = useMemo(() => {
    const s = new Set<string>(regUnions);
    for (const f of data?.facilities ?? []) if (f.union_bn && f.district_id === district && f.area === area) s.add(f.union_bn);
    return [...s].sort((a, b) => a.localeCompare(b, 'bn'));
  }, [data, district, area, regUnions]);
  const areaActive = division !== 'all' || district !== 'all' || area !== 'all' || union !== 'all';
  const inArea = (divisionId?: number | null, districtId?: number | null, rowArea?: string) =>
    inDistrict(divisionId, districtId) && (area === 'all' || (rowArea ?? '') === area);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LOC_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        const out: Partial<Record<Tab, HealthLoc>> = {};
        for (const t of TABS.map((x) => x.id)) {
          const v = saved[t];
          if (!v || typeof v !== 'object') continue;
          out[t] = {
            division: typeof v.division === 'number' ? v.division : 'all',
            district: typeof v.district === 'number' ? v.district : 'all',
            area: typeof v.area === 'string' && v.area ? v.area : 'all',
            union: typeof v.union === 'string' && v.union ? v.union : 'all',
          };
        }
        setLocs(out);
      }
    } catch {
      /* ignore */
    }
  }, []);
  function pickArea(v: 'all' | number, d: 'all' | number, a: string = 'all', u: string = 'all') {
    setLocs((m) => {
      const next = { ...m, [tab]: { division: v, district: d, area: a, union: u } };
      try {
        localStorage.setItem(LOC_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }
  // A remembered area that has no entries any more would hide everything: drop it.
  useEffect(() => {
    if (!data || data.needs_sql) return;
    if (division !== 'all' && !places.divisions.some(([id]) => id === division)) pickArea('all', 'all');
    else if (district !== 'all' && !places.districts.some((d) => d.id === district)) pickArea(division, 'all');
    else if (area !== 'all' && !hasRegistry && !areaOptions.includes(area)) pickArea(division, district);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, places]);

  const facilities = (kinds: string[]) =>
    (data?.facilities ?? []).filter(
      (f) => kinds.includes(f.kind) && inArea(f.division_id, f.district_id, f.area) && (union === 'all' || (f.union_bn ?? '') === union) && has([f.name, f.address, f.area, f.district_name, f.division_name, f.departments, f.notes, kindOf(f.kind).label, f.govt ? 'সরকারি' : 'বেসরকারি'])
    );
  const hospitalsAll = facilities(['hospital', 'clinic', 'diagnostic']);
  const typeCount = (t: FacilityType) => hospitalsAll.filter((f) => facilityType(f) === t).length;
  const hospitals = ftype === 'all' ? hospitalsAll : hospitalsAll.filter((f) => facilityType(f) === ftype);
  const pharmacies = facilities(['pharmacy']).filter((f) => !nightOnly || f.open_night || f.is_24h);
  const ambulances = facilities(['ambulance']);
  const facById = useMemo(() => new Map((data?.facilities ?? []).map((f) => [f.id, f])), [data]);
  const docFacOk = (fid: number | null | undefined) => {
    if (dFacility !== 'all') return fid === dFacility;
    if (dType === 'all') return true;
    const f = fid ? facById.get(fid) : undefined;
    return !!f && facilityType(f) === dType;
  };
  // every filter but the specialty — the chips count within this
  const doctorsAnySpec = (data?.doctors ?? []).filter(
    (d) =>
      docFacOk(d.facility_id) &&
      inArea(d.division_id, d.effective_district_id, d.area) &&
      has([d.name, d.specialty, d.degrees, d.facility_name, d.chamber, d.area, d.district_name])
  );
  const doctors = specialty === 'all' ? doctorsAnySpec : doctorsAnySpec.filter((d) => specialtyGroup(d.specialty) === specialty);
  const testNames = useMemo(() => {
    const present = new Set((data?.tests ?? []).map((t) => t.test_name));
    return [...COMMON_TESTS.filter((n) => present.has(n)), ...[...present].filter((n) => !COMMON_TESTS.includes(n)).sort()];
  }, [data]);
  const testGroups = useMemo(() => {
    const tq = testName.toLowerCase();
    const m = new Map<string, HealthTest[]>();
    for (const t of data?.tests ?? []) {
      if (!inArea(t.division_id, t.district_id, t.area)) continue;
      if (tq && !t.test_name.toLowerCase().includes(tq)) continue;
      if (!tq && query && !matches([t.test_name, t.facility_name, t.area])) continue;
      m.set(t.test_name, [...(m.get(t.test_name) ?? []), t]);
    }
    const low = (t: HealthTest) => t.price_min ?? t.price_max ?? Infinity;
    return [...m.entries()].map(([name, rows]) => ({ name, rows: rows.sort((a, b) => low(a) - low(b)) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, testName, query, division, district, area]);

  const counts: Record<Tab, number> = {
    hospitals: (data?.facilities ?? []).filter((f) => ['hospital', 'clinic', 'diagnostic'].includes(f.kind)).length + (data?.registry_total ?? 0),
    doctors: (data?.doctors.length ?? 0) + (data?.doctor_list_total ?? 0),
    tests: (data?.tests.length ?? 0) + (data?.test_list_total ?? 0),
    pharmacy: (data?.facilities ?? []).filter((f) => f.kind === 'pharmacy').length + (data?.pharmacy_list_total ?? 0),
    ambulance: (data?.facilities ?? []).filter((f) => f.kind === 'ambulance').length,
  };

  const onReport = (type: HealthTarget, id: number, label: string) => setReport({ type, id, label });
  useEffect(() => setPage(1), [tab, q, division, district, area, union, specialty, testName, nightOnly, ftype, dType, dFacility]);
  // a chosen place belongs to the area: a new area or kind starts from all places
  useEffect(() => setDFacility('all'), [division, district, area, dType]);

  // DGHS registry: paged on the server (≈৩৮ হাজার) with the same filters
  const [reg, setReg] = useState<RegistryPage | null>(null);
  // One list: the checked places first, then the registry, one pager.
  const mStart = (page - 1) * PER_PAGE;
  const vPage = hospitals.slice(mStart, mStart + PER_PAGE);
  const regNeed = PER_PAGE - vPage.length;
  const regOffset = Math.max(0, mStart - hospitals.length);
  useEffect(() => {
    if (!hasRegistry || tab !== 'hospitals') return;
    const u = new URLSearchParams({ offset: String(regOffset), limit: String(Math.max(1, regNeed)) });
    if (division !== 'all') u.set('division', String(division));
    if (district !== 'all') u.set('district', String(district));
    if (area !== 'all') u.set('area', area);
    if (union !== 'all') u.set('union', union);
    if (ftype !== 'all') u.set('type', ftype);
    if (q.trim()) u.set('q', q.trim());
    let live = true;
    const t = setTimeout(() => {
      fetch(`/api/health-services/registry?${u}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => live && setReg(d))
        .catch(() => live && setReg(null));
    }, q.trim() ? 300 : 0);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [hasRegistry, tab, regOffset, regNeed, q, division, district, area, union, ftype]);
  const regTypeCount = (t: FacilityType) => reg?.type_counts?.[t] ?? 0;

  // Doctors from published lists: paged on the server (≈৩ হাজার), after the checked ones.
  const hasDocList = (data?.doctor_list_total ?? 0) > 0;
  const [docList, setDocList] = useState<DoctorListPage | null>(null);
  const dStart = (page - 1) * PER_PAGE;
  const dPage = doctors.slice(dStart, dStart + PER_PAGE);
  const docNeed = PER_PAGE - dPage.length;
  const docOffset = Math.max(0, dStart - doctors.length);
  useEffect(() => {
    if (!hasDocList || tab !== 'doctors') return;
    const u = new URLSearchParams({ offset: String(docOffset), limit: String(Math.max(1, docNeed)) });
    if (division !== 'all') u.set('division', String(division));
    if (district !== 'all') u.set('district', String(district));
    if (area !== 'all') u.set('area', area);
    if (specialty !== 'all') u.set('specialty', specialty);
    if (dFacility !== 'all') u.set('facility', String(dFacility));
    else if (dType !== 'all') u.set('type', dType);
    if (q.trim()) u.set('q', q.trim());
    let live = true;
    const t = setTimeout(() => {
      fetch(`/api/health-services/doctors?${u}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => live && setDocList(d))
        .catch(() => live && setDocList(null));
    }, q.trim() ? 300 : 0);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [hasDocList, tab, docOffset, docNeed, q, division, district, area, specialty, dType, dFacility]);

  // places where doctors sit, in the chosen area: listed doctors' places (server)
  // + the checked doctors' places (here), with the number of doctors at each
  const [serverFacs, setServerFacs] = useState<DoctorFacility[]>([]);
  useEffect(() => {
    if (!hasDocList || tab !== 'doctors') return setServerFacs([]);
    const u = new URLSearchParams({ facilities: '1' });
    if (division !== 'all') u.set('division', String(division));
    if (district !== 'all') u.set('district', String(district));
    if (area !== 'all') u.set('area', area);
    if (dType !== 'all') u.set('type', dType);
    let live = true;
    fetch(`/api/health-services/doctors?${u}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && setServerFacs(Array.isArray(d?.facilities) ? d.facilities : []))
      .catch(() => live && setServerFacs([]));
    return () => {
      live = false;
    };
  }, [hasDocList, tab, division, district, area, dType]);
  // doctors per বিশেষজ্ঞতা: the checked ones here + the listed ones from the server
  const [serverSpecs, setServerSpecs] = useState<{ specialty: string; n: number }[]>([]);
  useEffect(() => {
    if (!hasDocList || tab !== 'doctors') return setServerSpecs([]);
    const u = new URLSearchParams({ specialties: '1' });
    if (division !== 'all') u.set('division', String(division));
    if (district !== 'all') u.set('district', String(district));
    if (area !== 'all') u.set('area', area);
    if (dFacility !== 'all') u.set('facility', String(dFacility));
    else if (dType !== 'all') u.set('type', dType);
    if (q.trim()) u.set('q', q.trim());
    let live = true;
    const t = setTimeout(() => {
      fetch(`/api/health-services/doctors?${u}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => live && setServerSpecs(Array.isArray(d?.specialties) ? d.specialties : []))
        .catch(() => live && setServerSpecs([]));
    }, q.trim() ? 300 : 0);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [hasDocList, tab, division, district, area, dType, dFacility, q]);
  const specCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of serverSpecs) m.set(x.specialty, (m.get(x.specialty) ?? 0) + x.n);
    for (const d of doctorsAnySpec) {
      const g = specialtyGroup(d.specialty);
      if (g) m.set(g, (m.get(g) ?? 0) + 1);
    }
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverSpecs, data, division, district, area, dType, dFacility, q]);
  const specialties = [...specCounts.entries()]
    .filter(([sp, n]) => n > 0 || sp === specialty)
    // most doctors first; "অন্যান্য" always last
    .sort((a, b) => Number(a[0] === 'অন্যান্য') - Number(b[0] === 'অন্যান্য') || b[1] - a[1] || a[0].localeCompare(b[0], 'bn'))
    .map(([sp]) => sp);
  if (specialty !== 'all' && !specialties.includes(specialty)) specialties.unshift(specialty);
  const specTotal = [...specCounts.values()].reduce((a, b) => a + b, 0);
  const docFacilities = useMemo(() => {
    const m = new Map<number, DoctorFacility>();
    for (const f of serverFacs) m.set(f.id, { ...f });
    for (const d of data?.doctors ?? []) {
      if (!d.facility_id || !inArea(d.division_id, d.effective_district_id, d.area)) continue;
      const f = facById.get(d.facility_id);
      if (!f || (dType !== 'all' && facilityType(f) !== dType)) continue;
      const cur = m.get(f.id);
      if (cur) cur.n += 1;
      else m.set(f.id, { id: f.id, name: f.name, kind: f.kind, govt: f.govt, area: f.area ?? '', district_name: f.district_name ?? null, n: 1 });
    }
    return [...m.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'bn'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverFacs, data, division, district, area, dType, facById]);
  const mapKind = tab === 'hospitals' ? 'hospital' : tab === 'doctors' ? 'doctor' : tab === 'pharmacy' ? 'pharmacy' : null;
  const pickedFac = dFacility === 'all' ? null : docFacilities.find((f) => f.id === dFacility) ?? (facById.get(dFacility) as DoctorFacility | undefined) ?? null;

  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4">
        <SectionHeader
          as="h1"
          gradient
          icon={<IconHeart className="h-6 w-6" />}
          tileClassName="bg-rose-500/15 text-rose-300"
          title="স্বাস্থ্য সেবা"
          subtitle="হাসপাতাল, ডাক্তারের চেম্বার, টেস্টের খরচ, রাতে খোলা ফার্মেসি আর অ্যাম্বুলেন্স — এক জায়গায়।"
        />

        {/* emergency first: one tap to 999 or the ambulance list */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:mt-4 sm:max-w-md" data-testid="health-emergency">
          <a href="tel:999" className="flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-red-600 px-3 text-sm font-bold sm:min-h-12 text-white shadow-lg shadow-red-600/25 transition active:scale-[0.98]">
            <IconPhone className="h-4 w-4" /> ৯৯৯ জরুরি কল
          </a>
          <button
            type="button"
            onClick={() => go('ambulance')}
            className="flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-red-500/30 sm:min-h-12 bg-red-500/10 px-3 text-sm font-bold text-red-300 transition active:scale-[0.98]"
          >
            🚑 অ্যাম্বুলেন্স
          </button>
        </div>
        <p className="mt-2.5 flex items-start gap-1.5 text-xs leading-relaxed text-ink-soft" data-testid="health-disclaimer">
          <IconAlert className="mt-px h-3.5 w-3.5 shrink-0 text-amber-500" />
          <span>
            খরচ ও সময় <b className="text-ink">আনুমানিক</b> — যাওয়ার আগে ফোন করে নিশ্চিত হোন।
          </span>
        </p>

        {/* on phones the tabs + search stay under the top bar while the list scrolls */}
        <div className="sticky top-[calc(4.9rem+var(--clock-h,0px))] z-30 -mx-4 mt-3 border-b border-line bg-cream/95 px-4 pb-2.5 pt-2 backdrop-blur-md sm:static sm:mx-0 sm:mt-6 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none" data-testid="health-sticky">
        {/* tabs: a 5-tile grid on phones (nothing hidden off-screen), pills from sm */}
        <div className="grid grid-cols-5 gap-1.5 sm:flex sm:flex-wrap sm:gap-2" role="tablist" aria-label="স্বাস্থ্য সেবার ধরন">
          {TABS.map((t) => {
            const on = tab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={on}
                onClick={() => go(t.id)}
                className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl border px-1 py-2 text-center text-[11px] font-bold leading-tight transition sm:flex-row sm:gap-1.5 sm:rounded-full sm:px-4 sm:py-2 sm:text-sm ${
                  on ? 'border-transparent btn-gradient text-white shadow-md' : 'border-line bg-surface text-ink-soft hover:text-ink'
                }`}
              >
                <span aria-hidden className="text-xl leading-none sm:text-base">{t.emoji}</span>
                <span className="w-full break-words sm:hidden">{t.short}</span>
                <span className="hidden whitespace-nowrap sm:inline">{t.label}</span>
                {data && (
                  <span title={bnNum(counts[t.id])} className={`max-w-full whitespace-nowrap rounded-full px-1 text-[10px] tracking-tight sm:px-1.5 sm:text-[11px] sm:tracking-normal ${on ? 'bg-white/25' : 'bg-overlay'}`}>
                    <span className="sm:hidden">{shortCount(counts[t.id])}</span>
                    <span className="hidden sm:inline">{bnNum(counts[t.id])}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* search + filters */}
        <div className="relative mt-2.5 sm:mt-4">
          <svg className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path strokeLinecap="round" d="m20 20-3.5-3.5" />
          </svg>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            type="search"
            enterKeyHint="search"
            placeholder={
              tab === 'doctors' ? 'ডাক্তার, বিশেষজ্ঞতা বা হাসপাতাল…' : tab === 'tests' ? 'টেস্ট বা সেন্টারের নাম…' : 'নাম বা এলাকা — বাংলা / English'
            }
            className="min-h-12 w-full rounded-2xl border border-line bg-surface pl-12 pr-12 text-[15px] text-ink outline-none transition focus:border-brand [&::-webkit-search-cancel-button]:hidden"
            aria-label="খুঁজুন"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ('')}
              aria-label="খোঁজা মুছুন"
              className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-overlay text-sm text-ink-soft"
            >
              ✕
            </button>
          )}
        </div>

        </div>

        {/* বিভাগ → জেলা: one tappable summary on phones, the dropdowns open under it */}
        {places.divisions.length > 0 && (
          <button
            type="button"
            onClick={() => setAreaOpen((o) => !o)}
            aria-expanded={areaOpen}
            className="mt-3 flex min-h-12 w-full items-center gap-2.5 rounded-2xl border border-line bg-surface px-3.5 text-left transition active:scale-[0.99] sm:hidden"
            data-testid="health-area-toggle"
          >
            <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-base">📍</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-semibold text-ink-soft">এলাকা</span>
              <span className="block truncate text-sm font-bold text-ink">
                {areaActive
                  ? [
                      places.divisions.find(([id]) => id === division)?.[1],
                      districtOptions.find((d) => d.id === district)?.name,
                      area !== 'all' ? area : null,
                      union !== 'all' ? union : null,
                    ]
                      .filter(Boolean)
                      .join(' › ') || 'বাছাই করা এলাকা'
                  : 'সারা দেশ — এলাকা বেছে নিন'}
              </span>
            </span>
            <span aria-hidden className={`text-ink-soft transition-transform ${areaOpen ? 'rotate-180' : ''}`}>▾</span>
          </button>
        )}
        {places.divisions.length > 0 && (
          <div className={`mt-2 ${areaOpen ? 'grid' : 'hidden'} grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center`} data-testid="health-area">
            <Dropdown
              label="বিভাগ"
              className="min-w-0 sm:w-52"
              value={String(division)}
              onChange={(v) => pickArea(v === 'all' ? 'all' : Number(v), 'all')}
              options={[{ value: 'all', label: 'সব বিভাগ' }, ...places.divisions.map(([id, name]) => ({ value: String(id), label: name }))]}
            />
            <Dropdown
              label="জেলা"
              className="min-w-0 sm:w-52"
              value={String(district)}
              onChange={(v) => pickArea(division, v === 'all' ? 'all' : Number(v))}
              options={[{ value: 'all', label: 'সব জেলা' }, ...districtOptions.map((d) => ({ value: String(d.id), label: d.name }))]}
            />
            {/* the listed pharmacies' উপজেলা picker (with counts) is portalled in here, beside জেলা */}
            {tab === 'pharmacy' && (data?.pharmacy_list_total ?? 0) > 0 && (
              <div id="health-pharmacy-upazila-slot" className="col-span-2 min-w-0 empty:hidden sm:col-span-1 sm:w-52" />
            )}
            {/* the listed pharmacies have their own উপজেলা picker (with counts) */}
            {areaOptions.length > 0 && !(tab === 'pharmacy' && (data?.pharmacy_list_total ?? 0) > 0) && (
              <Dropdown
                label="এরিয়া"
                testId="health-area-pick"
                className={`${tab === 'hospitals' ? '' : 'col-span-2 '}min-w-0 sm:col-span-1 sm:w-52`}
                value={area}
                onChange={(v) => pickArea(division, district, v)}
                options={[{ value: 'all', label: 'সব এরিয়া' }, ...areaOptions.map((a) => ({ value: a, label: a }))]}
              />
            )}
            {/* ইউনিয়ন sits beside এরিয়া (উপজেলা) on one row, on phones too */}
            {tab === 'hospitals' && areaOptions.length > 0 && (
              <Dropdown
                label="ইউনিয়ন"
                testId="health-union-pick"
                className="min-w-0 sm:w-52"
                value={union}
                disabled={area === 'all' || unionOptions.length === 0}
                onChange={(v) => pickArea(division, district, area, v)}
                options={[
                  { value: 'all', label: area === 'all' ? 'আগে এরিয়া বাছুন' : unionOptions.length ? 'সব ইউনিয়ন' : 'ইউনিয়ন দেওয়া নেই' },
                  ...unionOptions.map((u) => ({ value: u, label: u })),
                ]}
              />
            )}
            {areaActive && (
              <button
                onClick={() => pickArea('all', 'all')}
                className="col-span-2 min-h-10 rounded-xl px-3 text-sm font-bold text-brand underline underline-offset-2 sm:col-span-1"
              >
                ✕ এলাকার ফিল্টার মুছুন
              </button>
            )}
          </div>
        )}

        {/* ৬৪ জেলার মানচিত্র: জেলা বাছলে ওপরের ফিল্টারই বদলায়। খোঁজার সময় সরে যায়, যাতে ফল আগে আসে। */}
        {data && !query && mapKind && (
          <HealthMap
            kind={mapKind}
            district={district === 'all' ? null : district}
            inside={division === 'all' ? null : places.districts.filter((d) => d.division_id === division).map((d) => d.id)}
            onPick={(sid) => {
              const d = sid == null ? null : places.districts.find((x) => x.id === sid);
              if (d) pickArea(d.division_id, d.id);
              else if (sid == null) pickArea('all', 'all');
            }}
          />
        )}

        {tab === 'hospitals' && data && (hospitalsAll.length > 0 || hasRegistry) && (
          <div data-testid="health-type">
            <Chips
              value={ftype}
              onChange={(v) => setFtype(v as 'all' | FacilityType)}
              options={['all', ...FACILITY_TYPES.filter((t) => typeCount(t.key) + regTypeCount(t.key) > 0 || ftype === t.key || hasRegistry).map((t) => t.key)]}
              labelOf={(s) => {
                if (s === 'all') return hasRegistry ? 'সব' : `সব (${bnNum(hospitalsAll.length)})`;
                const n = typeCount(s as FacilityType) + regTypeCount(s as FacilityType);
                return `${FACILITY_TYPES.find((t) => t.key === s)?.label}${reg || !hasRegistry ? ` (${bnNum(n)})` : ''}`;
              }}
            />
          </div>
        )}
        {tab === 'doctors' && (
          <DoctorPlaces
            type={dType}
            onType={setDType}
            facilities={docFacilities}
            picked={dFacility}
            pickedFac={pickedFac}
            onPick={setDFacility}
          />
        )}
        {tab === 'doctors' && specialties.length > 0 && (
          <Chips
            value={specialty}
            onChange={setSpecialty}
            options={['all', ...specialties]}
            labelOf={(s) => (s === 'all' ? `সব বিশেষজ্ঞ (${bnNum(specTotal)})` : `${s} (${bnNum(specCounts.get(s) ?? 0)})`)}
          />
        )}
        {tab === 'tests' && testNames.length > 0 && (
          <Chips value={testName || 'all'} onChange={(v) => setTestName(v === 'all' ? '' : v)} options={['all', ...testNames]} labelOf={(s) => (s === 'all' ? 'সব টেস্ট' : s)} />
        )}
        {tab === 'pharmacy' && (data?.facilities ?? []).some((f) => f.kind === 'pharmacy') && (
          <div className="mt-3">
            <button
              onClick={() => setNightOnly((v) => !v)}
              aria-pressed={nightOnly}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-bold transition ${
                nightOnly ? 'border-transparent bg-indigo-600 text-white' : 'border-line bg-surface text-ink-soft'
              }`}
            >
              🌙 শুধু রাতে খোলা
            </button>
          </div>
        )}

        <div ref={listTop} className="mt-5" data-testid={`health-tab-${tab}`}>
          {data === null ? (
            <div className="grid gap-3 md:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-36 animate-pulse rounded-3xl bg-overlay" />
              ))}
            </div>
          ) : data.needs_sql || counts[tab] === 0 ? (
            <Empty soon={!!data.needs_sql} />
          ) : tab === 'hospitals' ? (
            hasRegistry ? (
              <MergedList
                verified={vPage}
                verifiedTotal={hospitals.length}
                reg={reg}
                regRows={regNeed > 0 && reg ? reg.rows.slice(0, regNeed) : []}
                page={page}
                onPage={turnPage}
                onReport={onReport}
              />
            ) : (
              <List items={hospitals} page={page} onPage={turnPage} render={(f) => <FacilityCard key={f.id} f={f} onReport={onReport} />} />
            )
          ) : tab === 'pharmacy' ? (
            (data.pharmacy_list_total ?? 0) > 0 ? (
              <>
                {pharmacies.length > 0 && (
                  <div className="mb-6">
                    <List items={pharmacies} page={page} onPage={turnPage} render={(f) => <FacilityCard key={f.id} f={f} onReport={onReport} />} />
                  </div>
                )}
                <ListedPharmacies
                  q={q}
                  division={division === 'all' ? null : division}
                  district={district === 'all' ? null : district}
                  onTop={() => {
                    const el = listTop.current;
                    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 110, behavior: 'smooth' });
                  }}
                />
              </>
            ) : (
              <List items={pharmacies} page={page} onPage={turnPage} render={(f) => <FacilityCard key={f.id} f={f} onReport={onReport} />} />
            )
          ) : tab === 'ambulance' ? (
            <List items={ambulances} page={page} onPage={turnPage} render={(f) => <FacilityCard key={f.id} f={f} onReport={onReport} />} />
          ) : tab === 'doctors' ? (
            hasDocList ? (
              <MergedDoctors
                verified={dPage}
                verifiedTotal={doctors.length}
                list={docList}
                listRows={docNeed > 0 && docList ? docList.rows.slice(0, docNeed) : []}
                page={page}
                onPage={turnPage}
                onReport={onReport}
              />
            ) : (
              <List items={doctors} page={page} onPage={turnPage} render={(d) => <DoctorCard key={d.id} d={d} onReport={onReport} />} />
            )
          ) : (data.test_list_total ?? 0) > 0 ? (
            <>
              {!query && <TestCompare division={division === 'all' ? null : division} district={district === 'all' ? null : district} />}
              {testGroups.length > 0 && (
                <div className="mb-6 grid gap-4 lg:grid-cols-2">
                  {testGroups.map((g) => (
                    <TestGroup key={g.name} name={g.name} rows={g.rows} onReport={onReport} />
                  ))}
                </div>
              )}
              <ListedTests
                q={q}
                division={division === 'all' ? null : division}
                district={district === 'all' ? null : district}
                onTop={() => {
                  const el = listTop.current;
                  if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 110, behavior: 'smooth' });
                }}
              />
            </>
          ) : testGroups.length === 0 ? (
            <NoMatch />
          ) : (
            (() => {
              const pg = paginate(testGroups, page, PER_PAGE);
              return (
                <>
                  <Shown from={pg.from} to={pg.to} total={testGroups.length} />
                  <div className="grid gap-4 lg:grid-cols-2">
                    {pg.rows.map((g) => (
                      <TestGroup key={g.name} name={g.name} rows={g.rows} onReport={onReport} />
                    ))}
                  </div>
                  <Pager page={pg.page} pages={pg.pages} onPage={turnPage} testId="health-pager" />
                </>
              );
            })()
          )}
        </div>

        <p className="mt-8 text-center text-xs text-ink-soft">
          কোনো হাসপাতাল, ডাক্তার বা খরচের তথ্য জানেন যা এখানে নেই? কার্ডের “তথ্য ভুল?” বাটনে বা অ্যাডমিনকে বার্তা দিয়ে জানান।
        </p>
      </main>
      {report && <ReportModal target={report} onClose={() => setReport(null)} />}
      <BottomNav />
    </>
  );
}

/* ---------- pieces ---------- */

function Chips({ value, onChange, options, labelOf }: { value: string; onChange: (v: string) => void; options: string[]; labelOf: (s: string) => string }) {
  return (
    <ScrollRow className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-1 [@media(pointer:fine)]:mx-0 [@media(pointer:fine)]:px-0" testId="health-chips">
      {options.map((o) => (
        <button
          key={o}
          onClick={() => onChange(o)}
          aria-pressed={value === o}
          className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
            value === o ? 'bg-brand text-white' : 'bg-overlay text-ink-soft hover:text-ink'
          }`}
        >
          {labelOf(o)}
        </button>
      ))}
    </ScrollRow>
  );
}

/** 15 cards on phones (one column), 16 on wider screens (two columns, so rows stay even). */
const PER_PAGE_PHONE = 15;
const PER_PAGE_WIDE = 16;
const WIDE_QUERY = '(min-width: 768px)';
function usePerPage(): number {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(WIDE_QUERY);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => (window.matchMedia(WIDE_QUERY).matches ? PER_PAGE_WIDE : PER_PAGE_PHONE),
    () => PER_PAGE_PHONE
  );
}

function Shown({ from, to, total }: { from: number; to: number; total: number }) {
  const PER_PAGE = usePerPage();
  if (total <= PER_PAGE) return null;
  return (
    <p className="mb-3 text-xs font-semibold text-ink-soft">
      মোট {bnNum(total)}টি · দেখানো হচ্ছে {bnNum(from)}–{bnNum(to)}
    </p>
  );
}

function List<T>({ items, render, page, onPage }: { items: T[]; render: (x: T) => React.ReactNode; page: number; onPage: (p: number) => void }) {
  const PER_PAGE = usePerPage();
  if (items.length === 0) return <NoMatch />;
  const pg = paginate(items, page, PER_PAGE);
  return (
    <>
      <Shown from={pg.from} to={pg.to} total={items.length} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">{pg.rows.map(render)}</div>
      <Pager page={pg.page} pages={pg.pages} onPage={onPage} testId="health-pager" />
    </>
  );
}

/** 35550 → "৩৬ হাজার" on phones, so the tab tile never overflows. */
function shortCount(n: number): string {
  if (n < 1000) return bnNum(n);
  return `${bnNum(n < 10000 ? (Math.round(n / 100) / 10).toString() : Math.round(n / 1000))} হাজার`;
}

/**
 * Hospitals tab with the DGHS registry: ONE list and ONE pager — the places we
 * checked first, then the registry's (marked "যাচাই করা হয়নি").
 */
function MergedList({
  verified,
  verifiedTotal,
  reg,
  regRows,
  page,
  onPage,
  onReport,
}: {
  verified: HealthFacility[];
  verifiedTotal: number;
  reg: RegistryPage | null;
  regRows: HealthFacility[];
  page: number;
  onPage: (p: number) => void;
  onReport: (t: HealthTarget, id: number, label: string) => void;
}) {
  const PER_PAGE = usePerPage();
  const regTotal = reg?.total ?? 0;
  const total = verifiedTotal + regTotal;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const from = (page - 1) * PER_PAGE + 1;
  const to = from - 1 + verified.length + regRows.length;
  if (reg && total === 0) return <NoMatch />;
  return (
    <section data-testid="health-merged">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <p className="text-xs font-semibold text-ink-soft" data-testid="health-merged-count">
          মোট {bnNum(total)}টি{to >= from ? ` · দেখানো হচ্ছে ${bnNum(from)}–${bnNum(to)}` : ''}
        </p>
        <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-ink-soft">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
            <IconCheck className="h-3 w-3" /> যাচাই করা {bnNum(verifiedTotal)}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-amber-300">🗂️ রেজিস্ট্রি {bnNum(regTotal)}</span>
        </p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
        {verified.map((f) => (
          <FacilityCard key={f.id} f={f} onReport={onReport} />
        ))}
        {regRows.length > 0 && (
          <div className="flex items-start gap-2 rounded-2xl border border-amber-500/25 bg-amber-500/[0.07] p-3 text-xs leading-relaxed text-ink md:col-span-2" data-testid="health-registry-note">
            <IconAlert className="mt-px h-4 w-4 shrink-0 text-amber-500" />
            <span>
              <b>সরকারি রেজিস্ট্রির তালিকা</b> — স্বাস্থ্য অধিদপ্তরের (DGHS) ফ্যাসিলিটি রেজিস্ট্রি থেকে নেওয়া, আমরা <b>যাচাই করিনি</b>। ফোন নম্বর বা ঠিকানা পুরনো হতে পারে।
            </span>
          </div>
        )}
        {regRows.map((f) => (
          <FacilityCard key={f.id} f={f} onReport={onReport} />
        ))}
        {reg === null && verified.length < PER_PAGE && [0, 1].map((i) => <div key={i} className="h-36 animate-pulse rounded-3xl bg-overlay" />)}
      </div>
      <Pager page={page} pages={pages} onPage={onPage} testId="health-pager" />
      {regRows.some((f) => f.approx_area && !(f.address ?? '').trim()) && (
        <p className="mt-3 text-[11px] text-ink-soft" data-testid="health-osm-credit">
          আনুমানিক এলাকার নাম OpenStreetMap থেকে:{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">
            © OpenStreetMap contributors
          </a>
        </p>
      )}
    </section>
  );
}

/**
 * Doctors tab with the published lists: ONE list and ONE pager — the doctors we
 * checked first, then the listed ones (marked "যাচাই করা হয়নি").
 */
function MergedDoctors({
  verified,
  verifiedTotal,
  list,
  listRows,
  page,
  onPage,
  onReport,
}: {
  verified: HealthDoctor[];
  verifiedTotal: number;
  list: DoctorListPage | null;
  listRows: HealthDoctor[];
  page: number;
  onPage: (p: number) => void;
  onReport: (t: HealthTarget, id: number, label: string) => void;
}) {
  const PER_PAGE = usePerPage();
  const listTotal = list?.total ?? 0;
  const total = verifiedTotal + listTotal;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const from = (page - 1) * PER_PAGE + 1;
  const to = from - 1 + verified.length + listRows.length;
  if (list && total === 0) return <NoMatch />;
  return (
    <section data-testid="health-doctors-merged">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <p className="text-xs font-semibold text-ink-soft" data-testid="health-doctors-count">
          মোট {bnNum(total)} জন{to >= from ? ` · দেখানো হচ্ছে ${bnNum(from)}–${bnNum(to)}` : ''}
        </p>
        <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-ink-soft">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
            <IconCheck className="h-3 w-3" /> যাচাই করা {bnNum(verifiedTotal)}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-amber-300">🗂️ তালিকা থেকে {bnNum(listTotal)}</span>
        </p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
        {verified.map((d) => (
          <DoctorCard key={d.id} d={d} onReport={onReport} />
        ))}
        {listRows.length > 0 && (
          <div className="flex items-start gap-2 rounded-2xl border border-amber-500/25 bg-amber-500/[0.07] p-3 text-xs leading-relaxed text-ink md:col-span-2" data-testid="health-doctor-list-note">
            <IconAlert className="mt-px h-4 w-4 shrink-0 text-amber-500" />
            <span>
              <b>প্রকাশিত তালিকা থেকে নেওয়া</b> — সরকারি হাসপাতালের প্রধানদের নাম স্বাস্থ্য অধিদপ্তরের (DGHS) ওয়েবসাইট থেকে, আর বেসরকারি হাসপাতালের ডাক্তারদের তথ্য সেই হাসপাতালের নিজের ওয়েবসাইট থেকে। আমরা <b>যাচাই করিনি</b> — চেম্বারের সময় বদলাতে পারে, যাওয়ার আগে ফোন করে নিশ্চিত হোন।
            </span>
          </div>
        )}
        {listRows.map((d) => (
          <DoctorCard key={d.id} d={d} onReport={onReport} />
        ))}
        {list === null && verified.length < PER_PAGE && [0, 1].map((i) => <div key={i} className="h-36 animate-pulse rounded-3xl bg-overlay" />)}
      </div>
      <Pager page={page} pages={pages} onPage={onPage} testId="health-pager" />
    </section>
  );
}

function Empty({ soon }: { soon: boolean }) {
  return (
    <div className="rounded-3xl border border-dashed border-line p-8 text-center">
      <p className="text-3xl" aria-hidden>🩺</p>
      <p className="mt-2 font-bold text-ink">{soon ? 'শীঘ্রই আসছে' : 'এখনো তথ্য যোগ হয়নি'}</p>
      <p className="mt-1 text-sm text-ink-soft">যাচাই করা তথ্য যোগ করা হচ্ছে — কিছুদিন পর আবার দেখুন।</p>
    </div>
  );
}

function NoMatch() {
  return <p className="rounded-3xl border border-line bg-surface p-6 text-center text-sm text-ink-soft">আপনার খোঁজের সাথে মেলে এমন কিছু পাওয়া যায়নি।</p>;
}

function Verified({ at }: { at: string | null }) {
  if (!at) return <span className="text-xs text-ink-soft">যাচাই তারিখ নেই</span>;
  const old = Date.now() - new Date(at).getTime() > STALE_DAYS * 86_400_000;
  return (
    <span className={`inline-flex items-center gap-1 text-xs ${old ? 'font-semibold text-amber-600' : 'text-ink-soft'}`}>
      <IconClock className="h-3.5 w-3.5" /> শেষ যাচাই: {timeAgoBn(at)}
      {old && ' — পুরনো হতে পারে'}
    </span>
  );
}

function Badge({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${tone}`}>{children}</span>;
}

function CallButton({ phone, label = 'কল করুন', wide = false }: { phone?: string | null; label?: string; wide?: boolean }) {
  const first = (phone || '').split(/[,/]/)[0].replace(/[^0-9+]/g, '');
  if (!first) return null;
  return (
    <a
      href={`tel:${first}`}
      className={`btn-gradient inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-sm font-bold text-white transition active:scale-[0.98] ${wide ? 'min-h-11 flex-[2]' : 'min-h-10'}`}
    >
      <IconPhone className="h-4 w-4 shrink-0" /> {label}
    </a>
  );
}

/** Long notes fold to two lines with "আরও দেখুন". */
function Notes({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 120;
  return (
    <div className="mt-1.5 text-sm text-ink-soft">
      <p className={open || !long ? '' : 'line-clamp-2'}>{text}</p>
      {long && (
        <button type="button" onClick={() => setOpen((v) => !v)} className="mt-0.5 text-xs font-bold text-brand">
          {open ? 'কম দেখুন' : 'আরও দেখুন'}
        </button>
      )}
    </div>
  );
}

function ReportButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl px-2 text-xs font-bold text-ink-soft hover:text-ink">
      ⚠️ তথ্য ভুল?
    </button>
  );
}

function FacilityCard({ f, onReport }: { f: HealthFacility; onReport: (t: HealthTarget, id: number, label: string) => void }) {
  const k = kindOf(f.kind);
  const fromRegistry = isRegistry(f);
  const [mapOpen, setMapOpen] = useState(false);
  const hasMap = f.kind !== 'ambulance' && Boolean(f.address || f.map_url || fromRegistry);
  const place = facilityPlace(f);
  return (
    <article className="flex min-w-0 flex-col rounded-3xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-overlay text-2xl" aria-hidden>
          {k.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold leading-snug text-ink">{f.name}</h3>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Badge tone="bg-overlay text-ink-soft">{fromRegistry && f.registry_type ? registryTypeBn(f.registry_type) : k.label}</Badge>
            {f.govt ? (
              <Badge tone="bg-emerald-500/15 text-emerald-600">সরকারি</Badge>
            ) : (
              ['hospital', 'clinic', 'diagnostic'].includes(f.kind) && <Badge tone="bg-sky-500/15 text-sky-600">বেসরকারি</Badge>
            )}
            {f.is_24h && <Badge tone="bg-red-500/15 text-red-600">২৪ ঘণ্টা</Badge>}
            {f.open_night && !f.is_24h && <Badge tone="bg-indigo-500/15 text-indigo-600">🌙 রাতে খোলা</Badge>}
            {f.is_demo && <Badge tone="bg-amber-500/15 text-amber-600">নমুনা</Badge>}
            {fromRegistry &&
              (f.phone ? (
                <Badge tone="bg-sky-500/15 text-sky-600">সরকারি রেজিস্ট্রি থেকে · ফোন নম্বর আছে</Badge>
              ) : (
                <Badge tone="bg-amber-500/15 text-amber-600">যাচাই করা হয়নি</Badge>
              ))}
          </div>
        </div>
      </div>
      {place.text && (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-sky-500/20 bg-sky-500/[0.07] px-3 py-2.5 text-sm leading-relaxed text-ink" data-testid="health-address">
          <IconPin className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
          <span className="min-w-0 flex-1">
            {place.text}
            {place.approx && (
              <span className="ml-1.5 inline-block rounded-md bg-overlay px-1.5 py-px align-middle text-[11px] font-semibold text-ink-soft" title="OpenStreetMap-এর ম্যাপ থেকে কাছের এলাকার নাম, ভুল হতে পারে">
                আনুমানিক এলাকা
              </span>
            )}
          </span>
        </p>
      )}
      {mapOpen && <MapModal f={f} onClose={() => setMapOpen(false)} />}
      {f.departments && (
        <p className="mt-1.5 text-sm text-ink">
          <span className="font-semibold text-ink-soft">বিভাগ: </span>
          {f.departments}
        </p>
      )}
      {f.notes && <Notes text={f.notes} />}
      <div className="mt-auto pt-4">
        <div className="flex items-center justify-between gap-2">
          {fromRegistry ? <span className="text-xs text-ink-soft">উৎস: DGHS রেজিস্ট্রি</span> : <Verified at={f.verified_at} />}
          <ReportButton onClick={() => onReport('facility', f.id, f.name)} />
        </div>
        <div className="mt-2 flex gap-2">
          <CallButton phone={f.phone} wide />
          {hasMap && (
            <button
              type="button"
              onClick={() => setMapOpen(true)}
              data-testid="health-map-btn"
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-600 px-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.98]"
            >
              <span aria-hidden>🗺️</span> ম্যাপ
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function DoctorCard({ d, onReport }: { d: HealthDoctor; onReport: (t: HealthTarget, id: number, label: string) => void }) {
  const fee = priceLabel(d.fee_min, d.fee_max, bnNum);
  const listed = isListedDoctor(d);
  const where = listed ? [d.facility_name, d.chamber].filter(Boolean).join(' · ') : d.facility_name || d.chamber;
  return (
    <article className="flex min-w-0 flex-col rounded-3xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-start gap-3">
        {d.photo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={d.photo_url} alt={d.name} loading="lazy" className="h-16 w-16 shrink-0 rounded-2xl object-cover ring-1 ring-line" data-testid="doctor-photo" />
        ) : (
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-xl font-bold text-sky-600" aria-hidden>
            {d.name.replace(/^(ডা\.?|Dr\.?|Prof\.?|Professor|\(Dr\.\)|\s)+/i, '').charAt(0)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="font-bold leading-snug text-ink">{d.name}</h3>
          {d.degrees && <p className="text-xs text-ink-soft">{d.degrees}</p>}
          {d.designation && <p className="text-xs font-semibold text-ink">{d.designation}</p>}
          <div className="mt-1 flex flex-wrap gap-1.5">
            {d.specialty && <Badge tone="bg-sky-500/15 text-sky-600">{d.specialty}</Badge>}
            {d.is_demo && <Badge tone="bg-amber-500/15 text-amber-600">নমুনা</Badge>}
            {listed && <Badge tone="bg-amber-500/15 text-amber-600">যাচাই করা হয়নি</Badge>}
          </div>
        </div>
      </div>
      <dl className="mt-3 space-y-1 text-sm">
        {where && (
          <div className="flex gap-1.5">
            <dt className="shrink-0 font-semibold text-ink-soft">চেম্বার:</dt>
            <dd className="min-w-0 text-ink">{[where, d.district_name].filter(Boolean).join(', ')}</dd>
          </div>
        )}
        {listed && d.workplace && (
          <div className="flex gap-1.5">
            <dt className="shrink-0 font-semibold text-ink-soft">কর্মস্থল:</dt>
            <dd className="min-w-0 text-ink">{d.workplace}</dd>
          </div>
        )}
        {(d.days || d.time_text) && (
          <div className="flex gap-1.5">
            <dt className="shrink-0 font-semibold text-ink-soft">সময়:</dt>
            <dd className="min-w-0 text-ink">{[d.days, d.time_text].filter(Boolean).join(' · ')}</dd>
          </div>
        )}
        {fee && (
          <div className="flex gap-1.5">
            <dt className="shrink-0 font-semibold text-ink-soft">ফি:</dt>
            <dd className="font-bold text-ink">{fee}</dd>
          </div>
        )}
      </dl>
      <div className="mt-auto pt-4">
        <div className="flex items-center justify-between gap-2">
          {listed ? (
            <span className="text-xs text-ink-soft">উৎস: {d.organization || 'প্রকাশিত তালিকা'}</span>
          ) : (
            <Verified at={d.verified_at} />
          )}
          <ReportButton onClick={() => onReport('doctor', d.id, d.name)} />
        </div>
        {d.serial_phone && (
          <div className="mt-2 flex">
            <CallButton phone={d.serial_phone} label="সিরিয়াল নিন" wide />
          </div>
        )}
      </div>
    </article>
  );
}

const SEARCH_DEBOUNCE = 400;
/** what is sent to the API: trimmed, one space between words, lower-case — and nothing at all under ৩ অক্ষর */
const searchQuery = (q: string) => {
  const t = q.replace(/\s+/g, ' ').trim().toLowerCase();
  return t.length >= MIN_QUERY ? t : '';
};

/**
 * টেস্টের খরচ from published price lists (hospitals' own pages, sasthyaseba.com,
 * a government fee chart): paged on the server, with category chips and a
 * centre picker. Not checked by us, so every card says so and links its source.
 */
function ListedTests({ q, division, district, onTop }: { q: string; division: number | null; district: number | null; onTop: () => void }) {
  const PER_PAGE = usePerPage();
  const [category, setCategory] = useState('');
  const [facility, setFacility] = useState<'all' | number>('all');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<TestPricePage | null>(null);
  useEffect(() => setPage(1), [q, division, district, category, facility]);
  // a new area starts from every centre
  useEffect(() => setFacility('all'), [division, district]);
  useEffect(() => {
    const u = new URLSearchParams({ offset: String((page - 1) * PER_PAGE), limit: String(PER_PAGE) });
    if (division) u.set('division', String(division));
    if (district) u.set('district', String(district));
    if (category) u.set('category', category);
    if (facility !== 'all') u.set('facility', String(facility));
    // a search needs ≥৩ অক্ষর, the same words always make the same URL (CDN cache hits), and typing waits 400 ms
    const sq = searchQuery(q);
    if (sq) u.set('q', sq);
    let live = true;
    const t = setTimeout(() => {
      fetch(`/api/health-services/test-prices?${u}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => live && setData(d))
        .catch(() => live && setData(null));
    }, sq ? SEARCH_DEBOUNCE : 0);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, division, district, category, facility, page, PER_PAGE]);
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.min(Math.ceil(total / PER_PAGE), Math.floor(MAX_OFFSET / PER_PAGE) + 1));
  const from = (page - 1) * PER_PAGE + 1;
  const to = from - 1 + (data?.rows.length ?? 0);
  const catTotal = (data?.categories ?? []).reduce((a, c) => a + c.n, 0);
  return (
    <section data-testid="health-listed-tests">
      <div className="flex items-start gap-2 rounded-2xl border border-amber-500/25 bg-amber-500/[0.07] p-3 text-xs leading-relaxed text-ink" data-testid="health-tests-note">
        <IconAlert className="mt-px h-4 w-4 shrink-0 text-amber-500" />
        <span>
          <b>প্রকাশিত দামের তালিকা</b> — হাসপাতালের নিজের ওয়েবসাইট, sasthyaseba.com আর সরকারি ফি চার্ট থেকে নেওয়া, আমরা <b>যাচাই করিনি</b>। দাম বদলাতে পারে — যাওয়ার আগে ফোন করে নিশ্চিত হোন।
        </span>
      </div>
      {data && data.facilities.length > 1 && (
        <div className="mt-3 sm:max-w-md">
          <Dropdown
            label="হাসপাতাল / সেন্টার"
            testId="health-test-facility"
            value={String(facility)}
            onChange={(v) => setFacility(v === 'all' ? 'all' : Number(v))}
            options={[{ value: 'all', label: `সব সেন্টার (${bnNum(data.facilities.length)})` }, ...data.facilities.map((f) => ({ value: String(f.id), label: `${f.name} (${bnNum(f.n)})` }))]}
          />
        </div>
      )}
      {data && data.categories.length > 0 && (
        <Chips
          value={category || 'all'}
          onChange={(v) => setCategory(v === 'all' ? '' : v)}
          options={['all', ...data.categories.map((c) => c.code)]}
          labelOf={(c) => (c === 'all' ? `সব ধরন (${bnNum(catTotal)})` : `${data.categories.find((x) => x.code === c)?.bn ?? c} (${bnNum(data.categories.find((x) => x.code === c)?.n ?? 0)})`)}
        />
      )}
      <div className="mt-4">
        {data === null ? (
          <div className="grid gap-3 md:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-3xl bg-overlay" />
            ))}
          </div>
        ) : total === 0 ? (
          <NoMatch />
        ) : (
          <>
            <p className="mb-3 text-xs font-semibold text-ink-soft" data-testid="health-tests-count">
              মোট {bnNum(total)}টি দাম{to >= from ? ` · দেখানো হচ্ছে ${bnNum(from)}–${bnNum(to)}` : ''}
            </p>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
              {data.rows.map((t) => (
                <ListedTestCard key={t.id} t={t} cat={data.categories.find((c) => c.code === t.category)?.bn} />
              ))}
            </div>
            <Pager
              page={page}
              pages={pages}
              onPage={(p) => {
                setPage(p);
                requestAnimationFrame(onTop);
              }}
              testId="health-tests-pager"
            />
          </>
        )}
      </div>
    </section>
  );
}

/**
 * ফার্মেসি from OpenStreetMap (HOT export on HDX): paged on the server, with
 * type chips and an upazila picker once a district is chosen. Not checked by
 * us and with no phone numbers, so every card says so and links its map entry.
 */
function ListedPharmacies({ q, division, district, onTop }: { q: string; division: number | null; district: number | null; onTop: () => void }) {
  const PER_PAGE = usePerPage();
  const [type, setType] = useState('');
  const [upazila, setUpazila] = useState('');
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const el = document.getElementById('health-pharmacy-upazila-slot');
    setSlot((cur) => (cur === el ? cur : el));
  });
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PharmacyPage | null>(null);
  useEffect(() => setPage(1), [q, division, district, type, upazila]);
  // a new area starts from every upazila
  useEffect(() => setUpazila(''), [division, district]);
  useEffect(() => {
    const u = new URLSearchParams({ offset: String((page - 1) * PER_PAGE), limit: String(PER_PAGE) });
    if (division) u.set('division', String(division));
    if (district) u.set('district', String(district));
    if (upazila) u.set('upazila', upazila);
    if (type) u.set('type', type);
    const sq = searchQuery(q);
    if (sq) u.set('q', sq);
    let live = true;
    const t = setTimeout(() => {
      fetch(`/api/health-services/pharmacies?${u}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => live && setData(d))
        .catch(() => live && setData(null));
    }, sq ? SEARCH_DEBOUNCE : 0);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, division, district, upazila, type, page, PER_PAGE]);
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.min(Math.ceil(total / PER_PAGE), Math.floor(MAX_OFFSET / PER_PAGE) + 1));
  const from = (page - 1) * PER_PAGE + 1;
  const to = from - 1 + (data?.rows.length ?? 0);
  const typeTotal = (data?.types ?? []).reduce((a, c) => a + c.n, 0);
  const typeBn = (c: string) => data?.types.find((x) => x.code === c)?.bn ?? c;
  return (
    <section data-testid="health-listed-pharmacies">
      <div className="flex items-start gap-2 rounded-2xl border border-amber-500/25 bg-amber-500/[0.07] p-3 text-xs leading-relaxed text-ink" data-testid="health-pharmacy-note">
        <IconAlert className="mt-px h-4 w-4 shrink-0 text-amber-500" />
        <span>
          <b>OpenStreetMap-এর ম্যাপ থেকে নেওয়া ফার্মেসি</b>, আমরা <b>যাচাই করিনি</b>। দেশের সব ফার্মেসি এখানে নেই, আর কোনোটার ফোন নম্বর নেই। যাওয়ার আগে ম্যাপে দেখে নিন। তথ্য © OpenStreetMap contributors।
        </span>
      </div>
      {data && data.upazilas.length > 1 && slot &&
        createPortal(
          <Dropdown
            label="উপজেলা / থানা"
            testId="health-pharmacy-upazila"
            value={upazila || 'all'}
            onChange={(v) => setUpazila(v === 'all' ? '' : v)}
            options={[{ value: 'all', label: `সব উপজেলা (${bnNum(data.upazilas.length)})` }, ...data.upazilas.map((x) => ({ value: x.name, label: `${x.name} (${bnNum(x.n)})` }))]}
          />,
          slot,
        )}
      {data && data.types.length > 1 && (
        <Chips
          value={type || 'all'}
          onChange={(v) => setType(v === 'all' ? '' : v)}
          options={['all', ...data.types.map((c) => c.code)]}
          labelOf={(c) => (c === 'all' ? `সব ধরন (${bnNum(typeTotal)})` : `${typeBn(c)} (${bnNum(data.types.find((x) => x.code === c)?.n ?? 0)})`)}
        />
      )}
      <div className="mt-4">
        {data === null ? (
          <div className="grid gap-3 md:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-3xl bg-overlay" />
            ))}
          </div>
        ) : total === 0 ? (
          <NoMatch />
        ) : (
          <>
            <p className="mb-3 text-xs font-semibold text-ink-soft" data-testid="health-pharmacies-count">
              মোট {bnNum(total)}টি ফার্মেসি{to >= from ? ` · দেখানো হচ্ছে ${bnNum(from)}–${bnNum(to)}` : ''}
            </p>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
              {data.rows.map((p) => (
                <ListedPharmacyCard key={p.id} p={p} typeLabel={typeBn(p.type)} />
              ))}
            </div>
            <Pager
              page={page}
              pages={pages}
              onPage={(p) => {
                setPage(p);
                requestAnimationFrame(onTop);
              }}
              testId="health-pharmacies-pager"
            />
          </>
        )}
      </div>
    </section>
  );
}

function ListedPharmacyCard({ p, typeLabel }: { p: ListedPharmacy; typeLabel: string }) {
  const place = [p.union, p.upazila, p.district_name].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
  return (
    <article className="min-w-0 rounded-3xl border border-line bg-surface p-4" data-testid="health-listed-pharmacy">
      <h3 className="break-words text-[15px] font-bold leading-snug text-ink">💊 {p.name}</h3>
      {p.alt_name && <p className="mt-0.5 break-words text-xs text-ink-soft">{p.alt_name}</p>}
      {place && (
        <p className="mt-2 flex items-start gap-1 text-sm text-ink">
          <IconPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft" /> <span className="min-w-0 break-words">{place}</span>
        </p>
      )}
      {p.address && <p className="mt-0.5 break-words text-xs text-ink-soft">{p.address}</p>}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Badge tone="bg-sky-500/10 text-sky-600">{p.chain ?? typeLabel}</Badge>
        {p.verified_at ? <Badge tone="bg-emerald-500/15 text-emerald-600">✓ যাচাই করা</Badge> : <Badge tone="bg-amber-500/10 text-amber-600">যাচাই করা হয়নি</Badge>}
        <a href={p.source_url} target="_blank" rel="noopener noreferrer nofollow" className="text-[11px] font-semibold text-ink-soft underline underline-offset-2">
          উৎস: OpenStreetMap
        </a>
      </div>
      <div className="mt-3 flex">
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.98]"
        >
          <span aria-hidden>🗺️</span> ম্যাপে দেখুন
        </a>
      </div>
    </article>
  );
}

function ListedTestCard({ t, cat }: { t: ListedTest; cat?: string }) {
  return (
    <article className="min-w-0 rounded-3xl border border-line bg-surface p-4" data-testid="health-listed-test">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-[15px] font-bold leading-snug text-ink">🧪 {t.name}</h3>
          {t.common_name && t.common_name.toLowerCase() !== t.name.toLowerCase() && <p className="mt-0.5 text-xs text-ink-soft">{t.common_name}</p>}
        </div>
        <div className="shrink-0 text-right">
          <p className="text-lg font-extrabold text-ink">৳{bnNum(t.offer_price ?? t.price)}</p>
          {t.offer_price != null && t.offer_price < t.price && <p className="text-xs text-ink-soft line-through">৳{bnNum(t.price)}</p>}
        </div>
      </div>
      <p className="mt-2 text-sm font-semibold text-ink">{t.facility_name}</p>
      <p className="text-xs text-ink-soft">
        {[t.facility_type, t.district_name].filter(Boolean).join(' · ')}
      </p>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {cat && <Badge tone="bg-sky-500/10 text-sky-600">{cat}</Badge>}
        {t.verified_at ? <Badge tone="bg-emerald-500/15 text-emerald-600">✓ যাচাই করা</Badge> : <Badge tone="bg-amber-500/10 text-amber-600">যাচাই করা হয়নি</Badge>}
        {t.source_url && (
          <a href={t.source_url} target="_blank" rel="noopener noreferrer nofollow" className="text-[11px] font-semibold text-ink-soft underline underline-offset-2">
            উৎস: {t.source}
          </a>
        )}
      </div>
    </article>
  );
}

function TestGroup({ name, rows, onReport }: { name: string; rows: HealthTest[]; onReport: (t: HealthTarget, id: number, label: string) => void }) {
  const lows = rows.map((r) => r.price_min ?? r.price_max).filter((v): v is number => v != null);
  const highs = rows.map((r) => r.price_max ?? r.price_min).filter((v): v is number => v != null);
  const min = lows.length ? Math.min(...lows) : null;
  const max = highs.length ? Math.max(...highs) : null;
  return (
    <section className="min-w-0 rounded-3xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg font-bold text-ink">🧪 {name}</h3>
        {min != null && max != null && (
          <p className="text-xs text-ink-soft">
            {bnNum(rows.length)}টি সেন্টারে · {priceLabel(min, max, bnNum)}
          </p>
        )}
      </div>
      <ul className="mt-3 divide-y divide-[color:var(--line)]">
        {rows.map((r, i) => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-ink">
                {r.facility_name}
                {i === 0 && rows.length > 1 && <Badge tone="bg-emerald-500/15 text-emerald-600">সবচেয়ে কম</Badge>}
                {r.is_demo && <Badge tone="bg-amber-500/15 text-amber-600">নমুনা</Badge>}
              </p>
              <Verified at={r.verified_at} />
            </div>
            <p className="shrink-0 text-base font-bold text-ink">{priceLabel(r.price_min, r.price_max, bnNum) || '—'}</p>
            <div className="flex shrink-0 items-center">
              <ReportButton onClick={() => onReport('test', r.id, `${r.test_name} — ${r.facility_name}`)} />
              {r.facility_phone && (
                <a
                  href={`tel:${r.facility_phone.split(/[,/]/)[0].replace(/[^0-9+]/g, '')}`}
                  aria-label={`${r.facility_name}-এ কল করুন`}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-overlay text-ink transition hover:bg-overlay-strong"
                >
                  <IconPhone className="h-4 w-4" />
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ReportModal({ target, onClose }: { target: { type: HealthTarget; id: number; label: string }; onClose: () => void }) {
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);

  async function send() {
    setErr('');
    if (message.trim().length < 3) return setErr('কী ভুল আছে লিখুন');
    setBusy(true);
    try {
      const res = await fetch('/api/health-services/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target_type: target.type, target_id: target.id, message, contact }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'পাঠানো যায়নি');
      setDone(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'পাঠানো যায়নি');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="তথ্য ভুল জানান" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-3xl border border-line bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-bold text-ink">তথ্য ভুল? জানান</p>
            <p className="truncate text-xs text-ink-soft">{target.label}</p>
          </div>
          <button onClick={onClose} aria-label="বন্ধ করুন" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-overlay text-ink">
            <IconX className="h-4 w-4" />
          </button>
        </div>
        {done ? (
          <div className="py-6 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-white">
              <IconCheck className="h-6 w-6" />
            </span>
            <p className="mt-3 font-bold text-ink">ধন্যবাদ! অ্যাডমিন যাচাই করে ঠিক করে দেবেন।</p>
            <button onClick={onClose} className="mt-4 min-h-11 rounded-xl bg-overlay px-6 text-sm font-bold text-ink">
              ঠিক আছে
            </button>
          </div>
        ) : (
          <>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              maxLength={600}
              placeholder="যেমন: ফোন নম্বর বদলে গেছে, এখন ফি ৮০০ টাকা, ডাক্তার এখন শুক্রবার বসেন না…"
              className="mt-4 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] text-ink outline-none focus:border-brand"
            />
            <input
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              maxLength={100}
              placeholder="আপনার নাম/নম্বর (ঐচ্ছিক — শুধু অ্যাডমিন দেখবেন)"
              className="mt-2 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-ink outline-none focus:border-brand"
            />
            {err && <p className="mt-2 text-sm font-semibold text-red-500">{err}</p>}
            <button onClick={send} disabled={busy} className="btn-gradient mt-3 min-h-12 w-full rounded-2xl text-sm font-bold text-white disabled:opacity-50">
              {busy ? 'পাঠানো হচ্ছে…' : 'পাঠান'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** Map of the place inside the page; tapping "Google Maps-এ খুলুন" opens the app / site. */
function MapModal({ f, onClose }: { f: HealthFacility; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  const open = mapOpenUrl(f);
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={`${f.name} — ম্যাপ`}>
      <button type="button" aria-label="বন্ধ করুন" onClick={onClose} className="absolute inset-0 bg-black/55" />
      <div className="relative w-full max-w-2xl overflow-hidden rounded-t-3xl bg-surface shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="font-bold leading-snug text-ink">{f.name}</p>
            <p className="mt-0.5 text-xs text-ink-soft">{facilityPlace(f).text}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-overlay text-ink">✕</button>
        </div>
        <a href={open} target="_blank" rel="noopener noreferrer" className="relative block" aria-label="Google Maps-এ খুলুন">
          <iframe title={`${f.name} ম্যাপ`} src={mapEmbedUrl(f)} className="pointer-events-none h-72 w-full border-0 sm:h-96" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          <span className="absolute inset-0" aria-hidden />
        </a>
        <div className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
          <a href={open} target="_blank" rel="noopener noreferrer" data-testid="health-map-open" className="btn-gradient flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-4 font-bold text-white">
            📍 Google Maps-এ খুলুন
          </a>
          {!f.map_url && <p className="text-xs text-ink-soft sm:max-w-[14rem]">নাম ও ঠিকানা দিয়ে খোঁজা হয়েছে — যাওয়ার আগে জায়গাটা মিলিয়ে নিন।</p>}
        </div>
      </div>
    </div>
  );
}

/**
 * ডাক্তার tab: pick the kind of place (সরকারি / বেসরকারি / ক্লিনিক /
 * ডায়াগনস্টিক) and then one place — the doctors list follows. The places in
 * the chosen area are shown as cards (most doctors first) and in a searchable
 * dropdown with every place.
 */
function DoctorPlaces({
  type,
  onType,
  facilities,
  picked,
  pickedFac,
  onPick,
}: {
  type: 'all' | FacilityType;
  onType: (t: 'all' | FacilityType) => void;
  facilities: DoctorFacility[];
  picked: 'all' | number;
  pickedFac: DoctorFacility | null;
  onPick: (id: 'all' | number) => void;
}) {
  const label = (f: { kind: string; govt: boolean }) => FACILITY_TYPES.find((t) => t.key === facilityType(f))?.label ?? kindOf(f.kind).label;
  return (
    <div className="mt-3 space-y-2.5 rounded-2xl border border-line bg-surface p-3 sm:p-4" data-testid="health-doc-places">
      <p className="text-sm font-bold text-ink">🏥 কোথায় বসেন — প্রতিষ্ঠান বেছে নিন</p>
      <ScrollRow className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 [@media(pointer:fine)]:mx-0 [@media(pointer:fine)]:px-0" role="tablist" ariaLabel="প্রতিষ্ঠানের ধরন">
        {(['all', ...FACILITY_TYPES.map((t) => t.key)] as ('all' | FacilityType)[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={type === t}
            onClick={() => onType(t)}
            className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${type === t ? 'bg-brand text-white' : 'bg-overlay text-ink-soft hover:text-ink'}`}
          >
            {t === 'all' ? 'সব ধরন' : FACILITY_TYPES.find((x) => x.key === t)?.label}
          </button>
        ))}
      </ScrollRow>
      <Dropdown
        label="প্রতিষ্ঠান"
        testId="health-doc-facility"
        value={String(picked)}
        onChange={(v) => onPick(v === 'all' ? 'all' : Number(v))}
        options={[
          { value: 'all', label: facilities.length ? `সব প্রতিষ্ঠান (${bnNum(facilities.length)}টি)` : 'এই এলাকায় প্রতিষ্ঠান পাওয়া যায়নি' },
          ...facilities.map((f) => ({ value: String(f.id), label: `${f.name} · ${bnNum(f.n)} জন` })),
          ...(pickedFac && !facilities.some((f) => f.id === pickedFac.id) ? [{ value: String(pickedFac.id), label: pickedFac.name }] : []),
        ]}
      />
      {picked === 'all' ? (
        facilities.length > 0 && (
          <ScrollRow className="no-scrollbar -mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 [@media(pointer:fine)]:mx-0 [@media(pointer:fine)]:px-0" testId="health-doc-place-cards">
            {facilities.slice(0, 12).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => onPick(f.id)}
                className="flex w-44 shrink-0 snap-start flex-col rounded-2xl border border-line bg-cream p-3 text-left transition hover:border-brand/40 active:scale-[0.98] sm:w-52"
              >
                <span className="flex items-center gap-1.5 text-[11px] font-bold text-ink-soft">
                  <span aria-hidden>{kindOf(f.kind).emoji}</span>
                  <span className={f.govt ? 'text-emerald-300' : 'text-sky-300'}>{label(f)}</span>
                </span>
                <span className="mt-1 line-clamp-2 text-sm font-bold leading-snug text-ink">{f.name}</span>
                <span className="mt-auto pt-1.5 text-[11px] text-ink-soft">
                  {[f.area, f.district_name].filter(Boolean).join(', ')}
                </span>
                <span className="mt-1 text-xs font-bold text-brand">👨‍⚕️ {bnNum(f.n)} জন ডাক্তার ›</span>
              </button>
            ))}
          </ScrollRow>
        )
      ) : (
        pickedFac && (
          <div className="flex items-center gap-3 rounded-2xl border border-brand/30 bg-brand/5 p-3" data-testid="health-doc-picked">
            <span className="text-2xl" aria-hidden>{kindOf(pickedFac.kind).emoji}</span>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-bold text-ink">{pickedFac.name}</p>
              <p className="text-[11px] text-ink-soft">{[label(pickedFac), pickedFac.area, pickedFac.district_name].filter(Boolean).join(' · ')}</p>
            </div>
            <button type="button" onClick={() => onPick('all')} className="shrink-0 rounded-xl bg-overlay px-3 py-2 text-xs font-bold text-ink">
              ✕ সব
            </button>
          </div>
        )
      )}
    </div>
  );
}
