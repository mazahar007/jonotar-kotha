'use client';

import { ListSkeleton } from '@/components/Skeleton';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MODERATION_LABEL, STATUS_LABEL, STATUS_OPTIONS, type ReportStatus } from '@/lib/types';
import { IconCheck, IconLogout, IconMegaphone, IconX } from '@/components/icons';
import AdminDashboard from '@/components/AdminDashboard';
import AdminTravel from '@/components/AdminTravel';
import AdminMap from '@/components/AdminMap';
import AdminHomeSections from '@/components/AdminHomeSections';
import AdminBroadcasts from '@/components/AdminBroadcasts';
import AdminComments from '@/components/AdminComments';import AdminLocations from '@/components/AdminLocations';
import AdminLiveShares from '@/components/AdminLiveShares';
import AdminMembers from '@/components/AdminMembers';
import AdminPush from '@/components/AdminPush';
import AdminRoads from '@/components/AdminRoads';
import AdminSettings from '@/components/AdminSettings';
import AdminSocial from '@/components/AdminSocial';
import AdminWelcome from '@/components/AdminWelcome';
import AdminUsers from '@/components/AdminUsers';
import AdminServices from '@/components/AdminServices';
import AdminHealth from '@/components/AdminHealth';
import AdminBazar from '@/components/AdminBazar';
import AdminListings from '@/components/AdminListings';
import AdminAgroHub from '@/components/AdminAgroHub';
import AdminJobsExtras from '@/components/AdminJobsExtras';
import AdminNavMenu from '@/components/AdminNavMenu';
import AdminFooterMenu from '@/components/AdminFooterMenu';
import AdminReportMedia from '@/components/AdminReportMedia';
import AdminInbox from '@/components/AdminInbox';
import ForceLightTheme from '@/components/ForceLightTheme';
import AdminSurveys from '@/components/AdminSurveys';
import AdminVoice from '@/components/AdminVoice';
import { ConfirmProvider, useConfirm } from '@/components/ConfirmProvider';
import { BTN_CANCEL, BTN_DELETE, BTN_EDIT } from '@/components/adminStyles';

type Tab = 'dashboard' | 'reports' | 'categories' | 'volunteers' | 'donors' | 'sos' | 'evidence' | 'shelters' | 'locations' | 'surveys' | 'members' | 'roads' | 'comments' | 'push' | 'broadcasts' | 'social' | 'welcome' | 'admins' | 'services' | 'health' | 'bazar' | 'jobs' | 'agro' | 'coop' | 'agrosvc' | 'travelguide' | 'lostfound' | 'renttuition' | 'map' | 'messages' | 'homesections' | 'navmenu' | 'settings';

const TABS: { id: Tab; label: string; endpoint: string }[] = [
  { id: 'dashboard', label: 'ড্যাশবোর্ড', endpoint: '' },
  { id: 'reports', label: 'রিপোর্ট', endpoint: '/api/reports' },
  { id: 'categories', label: 'ক্যাটাগরি', endpoint: '/api/categories' },
  { id: 'volunteers', label: 'স্বেচ্ছাসেবক', endpoint: '/api/volunteers' },
  { id: 'donors', label: 'রক্তদাতা', endpoint: '/api/blood-donors' },
  { id: 'sos', label: 'SOS ইনবক্স', endpoint: '/api/sos-alerts' },
  { id: 'evidence', label: 'প্রমাণ', endpoint: '/api/evidence' },
  { id: 'shelters', label: 'আশ্রয়', endpoint: '/api/shelters' },
  { id: 'locations', label: 'লোকেশন', endpoint: '' },
  { id: 'surveys', label: 'জরিপ', endpoint: '' },
  { id: 'members', label: 'সদস্য', endpoint: '' },
  { id: 'messages', label: 'বার্তা', endpoint: '' },
  { id: 'roads', label: 'রোড', endpoint: '' },
  { id: 'comments', label: 'মন্তব্য', endpoint: '' },
  { id: 'push', label: 'নোটিফিকেশন', endpoint: '' },
  { id: 'broadcasts', label: 'ঘোষণা', endpoint: '' },
  { id: 'social', label: 'সোশ্যাল লাইভ', endpoint: '' },
  { id: 'welcome', label: 'স্বাগত বার্তা', endpoint: '' },
  { id: 'admins', label: 'অ্যাডমিন ইউজার', endpoint: '' },
  { id: 'services', label: 'সেবা ডিরেক্টরি', endpoint: '' },
  { id: 'health', label: 'স্বাস্থ্য সেবা', endpoint: '' },
  { id: 'bazar', label: 'বাজারদর', endpoint: '' },
  { id: 'jobs', label: 'চাকরির বাজার', endpoint: '' },
  { id: 'agro', label: 'এগ্রো বিজনেস হাব', endpoint: '' },
  { id: 'coop', label: 'যৌথ বিক্রি', endpoint: '' },
  { id: 'agrosvc', label: 'সরকারি কৃষি সেবা', endpoint: '' },
  { id: 'travelguide', label: 'ভ্রমণ গাইড', endpoint: '' },
  { id: 'lostfound', label: 'হারানো-প্রাপ্তি', endpoint: '' },
  { id: 'renttuition', label: 'বাসা ভাড়া ও টিউশন', endpoint: '' },
  { id: 'map', label: 'লাইভ ম্যাপ', endpoint: '' },
  { id: 'homesections', label: 'হোম সেকশন', endpoint: '' },
  { id: 'navmenu', label: 'মেনু (হেডার ও ফুটার)', endpoint: '' },
  { id: 'settings', label: 'সেটিংস', endpoint: '' },
];

// editable fields per tab (excluding id)
const FIELDS: Record<Tab, { key: string; label: string; type?: 'text' | 'number' | 'check' }[]> = {
  reports: [
    { key: 'title', label: 'শিরোনাম' },
    { key: 'description', label: 'বর্ণনা' },
    { key: 'category', label: 'ক্যাটাগরি' },
    { key: 'location_name', label: 'এলাকা' },
    { key: 'distance_m', label: 'দূরত্ব (মি)', type: 'number' },
    { key: 'is_anonymous', label: 'বেনামী', type: 'check' },
    { key: 'time_ago', label: 'সময়' },
  ],
  categories: [{ key: 'name', label: 'নাম' }, { key: 'sort_order', label: 'ক্রম', type: 'number' }],
  volunteers: [
    { key: 'name', label: 'নাম' },
    { key: 'role', label: 'ভূমিকা' },
    { key: 'points', label: 'পয়েন্ট', type: 'number' },
  ],
  donors: [
    { key: 'name', label: 'নাম' },
    { key: 'blood_group', label: 'গ্রুপ' },
    { key: 'phone_masked', label: 'ফোন (মাস্কড)' },
    { key: 'distance_m', label: 'দূরত্ব (মি)', type: 'number' },
    { key: 'is_active', label: 'সক্রিয়', type: 'check' },
  ],
  sos: [
    { key: 'alert_type', label: 'ধরন' },
    { key: 'location', label: 'লোকেশন' },
    { key: 'status', label: 'স্ট্যাটাস' },
  ],
  evidence: [
    { key: 'title', label: 'শিরোনাম' },
    { key: 'media_url', label: 'মিডিয়া URL' },
    { key: 'encrypted', label: 'এনক্রিপ্টেড', type: 'check' },
  ],
  shelters: [
    { key: 'name', label: 'নাম' },
    { key: 'shelter_type', label: 'ধরন' },
    { key: 'distance_m', label: 'দূরত্ব (মি)', type: 'number' },
  ],
  // Managed by dedicated UIs (AdminLocations / AdminSurveys / AdminMembers / AdminRoads), not the generic form.
  locations: [],
  surveys: [],
  members: [],
  roads: [],
  // Managed by a dedicated UI (AdminComments), not the generic form.
  comments: [],
  // Managed by a dedicated UI (AdminPush), not the generic form.
  push: [],
  // Managed by a dedicated UI (AdminBroadcasts), not the generic form.
  broadcasts: [],
  // Managed by a dedicated UI (AdminSocial), not the generic form.
  social: [],
  welcome: [],
  admins: [],
  services: [],
  health: [],
  bazar: [],
  jobs: [],
  agro: [],
  coop: [],
  agrosvc: [],
  travelguide: [],
  lostfound: [],
  renttuition: [],
  map: [],
  messages: [],
  dashboard: [],
  // Managed by a dedicated UI (AdminSettings), not the generic form.
  homesections: [],
  navmenu: [],
  settings: [],
};

/** Sidebar groups (mzsalumni admin style): collapsible sections of tabs. */
const NAV_GROUPS: { title: string; tabs: Tab[] }[] = [
  { title: 'অনুমোদন', tabs: ['reports', 'social', 'comments', 'members', 'messages', 'sos'] },
  { title: 'প্রকাশ করুন', tabs: ['broadcasts', 'push', 'surveys', 'roads', 'welcome'] },
  { title: 'তথ্য ব্যবস্থাপনা', tabs: ['services', 'health', 'bazar', 'jobs', 'agro', 'travelguide', 'lostfound', 'renttuition', 'map', 'categories', 'volunteers', 'donors', 'evidence', 'shelters'] },
  { title: 'এলাকা ও সেটিংস', tabs: ['locations', 'admins', 'homesections', 'navmenu', 'settings'] },
];

const bnDigits = (n: number) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

const labelOf = (t: Tab) => TABS.find((x) => x.id === t)!.label;

interface Row {
  id: number;
  [k: string]: unknown;
}

function AdminPageInner() {
  const router = useRouter();
  const ask = useConfirm();
  const [tab, setTab] = useState<Tab>('dashboard');
  const tabRef = useRef(tab);
  tabRef.current = tab;
  // Panels once opened stay mounted (hidden) so switching back is instant and keeps their state.
  // A panel left for more than a minute is opened afresh (new key → reloads its data), so the
  // admin never works from an old list; a quick back-and-forth keeps it as it was.
  const [visited, setVisited] = useState<Tab[]>([tab]);
  const [epoch, setEpoch] = useState<Partial<Record<Tab, number>>>({});
  const leftAt = useRef<Partial<Record<Tab, number>>>({});
  const prevTab = useRef(tab);
  useEffect(() => {
    const prev = prevTab.current;
    if (prev !== tab) leftAt.current[prev] = Date.now();
    prevTab.current = tab;
    const away = leftAt.current[tab];
    if (away && Date.now() - away > 60_000) setEpoch((e) => ({ ...e, [tab]: (e[tab] ?? 0) + 1 }));
    setVisited((v) => (v.includes(tab) ? v : [...v, tab]));
  }, [tab]);
  const [navOpen, setNavOpen] = useState(false);
  // All sidebar groups start closed; the admin clicks a group to open it.
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const [addNext, setAddNext] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  // Reports tab: which moderation state to list (new reports wait for approval).
  const [modFilter, setModFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [editing, setEditing] = useState<Row | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});

  // Tabs with their own panel component (the rest are the generic list below).
  const PANELS: Partial<Record<Tab, React.ReactNode>> = {
    locations: <AdminLocations />,
    surveys: <AdminSurveys />,
    members: <AdminMembers />,
    roads: <AdminRoads />,
    comments: <AdminComments />,
    push: <AdminPush />,
    broadcasts: <AdminBroadcasts />,
    social: <AdminSocial />,
    welcome: <AdminWelcome />,
    messages: <AdminInbox />,
    services: <AdminServices />,
    health: <AdminHealth />,
    bazar: <AdminBazar />,
    jobs: (
      <div className="space-y-4">
        <AdminJobsExtras />
        <AdminListings key="job" kind="job" />
      </div>
    ),
    agro: <AdminAgroHub />,
    coop: <AdminListings key="coop" kind="coop" />,
    agrosvc: <AdminListings key="agrosvc" kind="agrosvc" />,
    travelguide: <AdminTravel />,
    lostfound: <AdminListings key="lost" kind="lost" />,
    renttuition: (
      <div className="space-y-10">
        <AdminListings key="rent" kind="rent" />
        <AdminListings key="tuition" kind="tuition" />
      </div>
    ),
    map: <AdminMap />,
    admins: <AdminUsers />,
    homesections: <AdminHomeSections />,
    navmenu: (
      <div className="space-y-10">
        <AdminNavMenu />
        <AdminFooterMenu />
      </div>
    ),
    settings: <AdminSettings />,
  };

  const endpoint = TABS.find((t) => t.id === tab)!.endpoint;

  // The last list each tab showed: going back to a tab shows it at once while a fresh copy loads.
  const rowsCache = useRef<Record<string, Row[]>>({});
  const load = useCallback(async () => {
    if (!endpoint) {
      // Locations tab uses its own component & data flow.
      setRows([]);
      setLoading(false);
      return;
    }
    const cached = rowsCache.current[endpoint];
    if (cached) {
      setRows(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    try {
      const res = await fetch(`${endpoint}${endpoint.includes('?') ? '&' : '?'}fresh=${Date.now()}`, { cache: 'no-store' });
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      rowsCache.current[endpoint] = list;
      if (endpoint === TABS.find((t) => t.id === tabRef.current)?.endpoint) setRows(list);
    } catch {
      if (!cached) setRows([]);
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    setEditing(null);
    setAdding(false);
    load();
  }, [load]);

  useEffect(() => {
    if (addNext && !loading && endpoint) {
      setAddNext(false);
      openAdd();
    }
    // openAdd reads the current tab's FIELDS; run only when loading settles
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addNext, loading, endpoint]);

  // Who is logged in (shown at the bottom of the sidebar).
  const [me, setMe] = useState<{ name: string; username: string; role: string } | null>(null);
  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setMe(d))
      .catch(() => {});
  }, []);

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  function openEdit(r: Row) {
    setAdding(false);
    setEditing(r);
    setForm({ ...r });
  }

  function openAdd() {
    setEditing(null);
    setAdding(true);
    const f: Record<string, unknown> = {};
    for (const fld of FIELDS[tab]) f[fld.key] = fld.type === 'check' ? false : fld.type === 'number' ? 0 : '';
    setForm(f);
  }

  async function save() {
    const url = adding ? endpoint : `${endpoint}/${editing!.id}`;
    const method = adding ? 'POST' : 'PATCH';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setEditing(null);
      setAdding(false);
      load();
    } else {
      alert('সংরক্ষণ করা যায়নি');
    }
  }

  async function remove(id: number) {
    const target = rows.find((x) => x.id === id);
    if (!(await ask({ message: target ? `"${rowTitle(target)}" মুছে যাবে।` : 'এটি মুছে যাবে।' }))) return;
    const res = await fetch(`${endpoint}/${id}`, { method: 'DELETE' });
    if (res.ok) load();
    else alert('মোছা যায়নি');
  }

  async function setModeration(id: number, moderation: 'approved' | 'rejected' | 'pending') {
    const res = await fetch(`/api/reports/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ moderation }),
    });
    if (res.ok) load();
    else alert('আপডেট করা যায়নি — Supabase-এ schema-v22-moderation-profile.sql চালানো হয়েছে কি?');
  }

  async function setStatus(id: number, status: ReportStatus) {
    const res = await fetch(`/api/reports/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) load();
    else alert('আপডেট করা যায়নি');
  }

  function rowTitle(r: Row): string {
    return String(r.title ?? r.name ?? r.label ?? r.area ?? `#${r.id}`);
  }

  // Reload keeps the admin on the same page: the open section lives in the
  // URL (?tab=…) and is restored on load.
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t && t !== 'dashboard' && TABS.some((x) => x.id === t)) {
      setTab(t as Tab);
      const group = NAV_GROUPS.find((g) => g.tabs.includes(t as Tab));
      if (group) setOpenGroups((prev) => new Set(prev).add(group.title));
    }
  }, []);

  /** Open a section from the sidebar or a dashboard shortcut. */
  function go(t: string, add = false) {
    setTab(t as Tab);
    try {
      const url = new URL(window.location.href);
      if (t === 'dashboard') url.searchParams.delete('tab');
      else url.searchParams.set('tab', t);
      url.searchParams.delete('sub');
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new CustomEvent('jk-admin-tab', { detail: t }));
    setAddNext(add);
    setNavOpen(false);
    // Arriving from a dashboard shortcut: open the group that holds the page
    // so the highlighted item is visible.
    const group = NAV_GROUPS.find((g) => g.tabs.includes(t as Tab));
    if (group) setOpenGroups((prev) => (prev.has(group.title) ? prev : new Set(prev).add(group.title)));
    if (typeof window !== 'undefined') window.scrollTo({ top: 0 });
  }

  const navItem = (t: Tab, nested = true) => (
    <button
      key={t}
      type="button"
      onClick={() => go(t)}
      aria-current={tab === t ? 'page' : undefined}
      className={`block w-full rounded-xl px-3 py-2 text-left text-sm transition ${
        tab === t ? 'btn-gradient font-semibold text-white' : 'text-white/70 hover:bg-white/5 hover:text-white'
      } ${nested ? '' : 'font-semibold'}`}
    >
      {labelOf(t)}
    </button>
  );

  return (
    <main className="section-fullbleed flex min-h-dvh bg-cream">
      {/* 🎤 voice commands (phone Chrome too) */}
      <AdminVoice currentTab={tab} onOpenTab={(t) => go(t)} onOpenMenu={() => setNavOpen(true)} />
      {/* ============ SIDEBAR (mzsalumni admin style) ============ */}
      {navOpen && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setNavOpen(false)} aria-hidden />}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col bg-[#0d1424] text-white transition-transform duration-300 lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0 ${
          navOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="অ্যাডমিন মেনু"
      >
        <div className="flex items-center gap-3 px-4 py-5">
          <span className="btn-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
            <IconMegaphone className="h-5 w-5 text-white" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-bold">অ্যাডমিন প্যানেল</p>
            <p className="truncate text-xs text-white/50">জনতার কথা</p>
          </div>
          <button type="button" onClick={() => setNavOpen(false)} className="ml-auto rounded-full p-1.5 text-white/70 lg:hidden" aria-label="মেনু বন্ধ করুন">
            <IconX className="h-5 w-5" />
          </button>
        </div>

        <nav className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-3 pb-4">
          {navItem('dashboard', false)}
          {NAV_GROUPS.map((g) => {
            const closed = !openGroups.has(g.title);
            return (
              <div key={g.title}>
                <button
                  type="button"
                  onClick={() =>
                    setOpenGroups((prev) => {
                      const n = new Set(prev);
                      if (n.has(g.title)) n.delete(g.title);
                      else n.add(g.title);
                      return n;
                    })
                  }
                  aria-expanded={!closed}
                  className="flex w-full items-center justify-between px-3 py-1.5 text-sm font-bold text-white"
                >
                  {g.title}
                  <svg className={`h-4 w-4 text-white/60 transition-transform ${closed ? '' : 'rotate-180'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                  </svg>
                </button>
                {!closed && <div className="ml-4 mt-1 space-y-0.5 border-l border-white/10 pl-2">{g.tabs.map((t) => navItem(t))}</div>}
              </div>
            );
          })}
        </nav>

        <div className="border-t border-white/10 px-4 py-4">
          <p className="truncate text-sm font-semibold">{me ? me.name : 'অ্যাডমিন'}</p>
          <p className="truncate text-xs text-white/50">{me ? `@${me.username} · ${me.role === 'owner' ? 'প্রধান অ্যাডমিন' : 'অ্যাডমিন'}` : 'লগইন করা'}</p>
          <div className="mt-3 flex items-center gap-2">
            <Link href="/" className="rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/5">
              সাইট দেখুন ↗
            </Link>
            <button onClick={logout} className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-[#0d1424]">
              <IconLogout className="h-3.5 w-3.5" /> লগআউট
            </button>
          </div>
        </div>
      </aside>

      {/* ============ CONTENT ============ */}
      <div className="admin-content min-w-0 flex-1">
        <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur lg:hidden">
          <button type="button" onClick={() => setNavOpen(true)} className="rounded-xl bg-overlay p-2 text-ink" aria-label="মেনু খুলুন">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <p className="font-bold text-ink">{labelOf(tab)}</p>
        </div>

        <div className="mx-auto w-full max-w-6xl px-4 py-6 lg:px-10 lg:py-10">
        {tab !== 'dashboard' && <h1 className="mb-6 hidden text-2xl font-bold text-ink lg:block">{labelOf(tab)}</h1>}
        {tab === 'dashboard' && <AdminDashboard onGo={go} />}
        {(Object.keys(PANELS) as Tab[])
          .filter((id) => visited.includes(id))
          .map((id) => (
            <div key={`${id}-${epoch[id] ?? 0}`} hidden={tab !== id}>
              {PANELS[id]}
            </div>
          ))}
        {!(tab in PANELS) && tab !== 'dashboard' && (
          <>
        {tab === 'sos' && <AdminLiveShares />}
        <button
          onClick={openAdd}
          className="mb-3 w-full rounded-2xl border-2 border-dashed border-line-strong py-3 text-sm font-bold text-ink-soft"
        >
          + নতুন যোগ করুন
        </button>

        {loading && <ListSkeleton rows={4} />}

        {tab === 'reports' && !loading && (
          <div className="mb-3 flex flex-wrap gap-2" role="tablist" aria-label="রিপোর্টের অবস্থা">
            {(['pending', 'approved', 'rejected', 'all'] as const).map((m) => {
              const n = m === 'all' ? rows.length : rows.filter((r) => (r.moderation ?? 'approved') === m).length;
              return (
                <button
                  key={m}
                  role="tab"
                  aria-selected={modFilter === m}
                  onClick={() => setModFilter(m)}
                  className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                    modFilter === m ? 'btn-gradient text-white' : 'bg-surface text-ink-soft ring-1 ring-inset ring-line'
                  }`}
                >
                  {m === 'all' ? 'সব' : MODERATION_LABEL[m]} ({bnDigits(n)})
                </button>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-[minmax(0,1fr)] gap-2 lg:grid-cols-2">
          {(tab === 'reports' && modFilter !== 'all' ? rows.filter((r) => (r.moderation ?? 'approved') === modFilter) : rows).map((r) => (
            <div key={r.id} className="rounded-2xl bg-surface border border-line p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">{rowTitle(r)}</p>
                  {tab === 'reports' && (
                    <>
                      <p className="mt-0.5 text-xs text-ink-soft">
                        {String(r.category ?? '')} · {String(r.location_name ?? '')} ·{' '}
                        {STATUS_LABEL[(r.status as ReportStatus) ?? 'pending']}
                        {r.is_anonymous ? ' · গোপন বাক্স' : ''}
                      </p>
                      {(r.union_name || r.upazila_name || r.district_name) && (
                        <p className="mt-0.5 text-xs font-semibold text-ink-soft">
                          {[r.union_name, r.upazila_name, r.district_name]
                            .filter(Boolean)
                            .map(String)
                            .join(', ')}
                        </p>
                      )}
                    </>
                  )}
                  {tab === 'sos' && (
                    <p className="mt-0.5 text-xs text-ink-soft">
                      {String(r.created_at ? new Date(String(r.created_at)).toLocaleString('bn-BD') : '')}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button onClick={() => openEdit(r)} className={BTN_EDIT}>
                    এডিট
                  </button>
                  <button onClick={() => remove(r.id)} className={BTN_DELETE}>
                    মুছুন
                  </button>
                </div>
              </div>

              {tab === 'reports' && (
                <AdminReportMedia id={r.id} urls={Array.isArray(r.media_urls) ? (r.media_urls as string[]) : []} onSaved={load} />
              )}

              {tab === 'reports' && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-xl bg-overlay p-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      (r.moderation ?? 'approved') === 'pending'
                        ? 'bg-amber-500/15 text-amber-300'
                        : (r.moderation ?? 'approved') === 'rejected'
                          ? 'bg-red-500/15 text-red-300'
                          : 'bg-emerald-500/15 text-emerald-300'
                    }`}
                  >
                    {MODERATION_LABEL[(r.moderation as 'pending' | 'approved' | 'rejected') ?? 'approved']}
                  </span>
                  {r.member_id ? <span className="text-[11px] text-ink-soft">সদস্যের রিপোর্ট</span> : <span className="text-[11px] text-ink-soft">অতিথির রিপোর্ট</span>}
                  <span className="ml-auto flex gap-1.5">
                    {(r.moderation ?? 'approved') !== 'approved' && (
                      <button onClick={() => setModeration(r.id, 'approved')} className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500">
                        ✓ অনুমোদন দিন
                      </button>
                    )}
                    {(r.moderation ?? 'approved') !== 'rejected' && (
                      <button onClick={() => setModeration(r.id, 'rejected')} className={BTN_DELETE}>
                        {(r.moderation ?? 'approved') === 'approved' ? 'প্রকাশ বন্ধ করুন' : 'প্রকাশ করবেন না'}
                      </button>
                    )}
                  </span>
                </div>
              )}

              {tab === 'reports' && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {STATUS_OPTIONS.map((s) => (
                    <button
                      key={s.value}
                      onClick={() => setStatus(r.id, s.value)}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                        r.status === s.value ? 'btn-gradient text-white' : 'bg-cream text-ink-soft'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {!loading && tab === 'reports' && rows.length > 0 && modFilter !== 'all' && !rows.some((r) => (r.moderation ?? 'approved') === modFilter) && (
          <p className="rounded-2xl bg-surface border border-line p-8 text-center text-sm text-ink-soft">
            {modFilter === 'pending' ? 'অনুমোদনের অপেক্ষায় কোনো রিপোর্ট নেই ✓' : 'এই তালিকায় কোনো রিপোর্ট নেই।'}
          </p>
        )}
        {!loading && rows.length === 0 && (
          <p className="rounded-2xl bg-surface border border-line p-8 text-center text-sm text-ink-soft">কোনো ডেটা নেই।</p>
        )}
          </>
        )}
        </div>
      </div>

      {(editing || adding) && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50">
          <div className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-cream p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold text-ink">{adding ? 'নতুন যোগ করুন' : 'এডিট করুন'}</h2>
              <button
                onClick={() => {
                  setEditing(null);
                  setAdding(false);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-surface"
              >
                <IconX className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              {FIELDS[tab].map((f) => (
                <label key={f.key} className="block">
                  <span className="mb-1 block text-xs font-bold text-ink-soft">{f.label}</span>
                  {f.type === 'check' ? (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, [f.key]: !form[f.key] })}
                      className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold ${
                        form[f.key] ? 'bg-emerald-500/15 text-emerald-300' : 'bg-surface text-ink-soft'
                      }`}
                    >
                      {form[f.key] ? <IconCheck className="h-4 w-4" /> : <IconX className="h-4 w-4" />}
                      {form[f.key] ? 'হ্যাঁ' : 'না'}
                    </button>
                  ) : (
                    <input
                      type={f.type === 'number' ? 'number' : 'text'}
                      value={String(form[f.key] ?? '')}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          [f.key]: f.type === 'number' ? Number(e.target.value) : e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm outline-none focus:border-brand"
                    />
                  )}
                </label>
              ))}
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button onClick={save} className="min-h-12 rounded-2xl btn-gradient font-bold text-white">
                সংরক্ষণ করুন
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setAdding(false);
                }}
                className={`min-h-12 rounded-2xl ${BTN_CANCEL}`}
              >
                বাতিল
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function AdminPage() {
  return (
    <ConfirmProvider>
      <ForceLightTheme />
      <AdminPageInner />
    </ConfirmProvider>
  );
}
