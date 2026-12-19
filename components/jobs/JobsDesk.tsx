'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import BottomNav from '../BottomNav';
import SectionHeader from '../SectionHeader';
import AreaFilter, { NO_AREA, type AreaValue } from '../listings/AreaFilter';
import ListingCard, { ListingDetail } from '../listings/ListingCard';
import { getStoredToken, useMember } from '@/lib/member';
import { timeAgoBn } from '@/lib/time';
import { APP_STATUS_BN, type Application, type AppStatus, type JobAlert, type JobProfile } from '@/lib/jobs-types';
import { KINDS, type Listing } from '@/lib/listings-types';

const hdr = (): Record<string, string> => {
  const t = getStoredToken();
  return { 'Content-Type': 'application/json', ...(t ? { 'x-member-token': t } : {}) };
};
const inputCls = 'w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] text-ink outline-none transition placeholder:text-ink-soft/70 focus:border-brand focus:ring-2 focus:ring-brand/20';
const TABS = [
  { id: 'profile', label: '🧾 আমার প্রোফাইল' },
  { id: 'applied', label: '📨 আমার আবেদন' },
  { id: 'saved', label: '🔖 সেভ করা' },
  { id: 'alerts', label: '🔔 চাকরির অ্যালার্ট' },
  { id: 'posts', label: '💼 আমার পোস্ট ও আবেদনকারী' },
] as const;
type Tab = (typeof TABS)[number]['id'];

/** /jobs/me — the member's job desk: CV profile, applications, saved jobs, alerts, own posts with applicants. */
export default function JobsDesk() {
  const { member } = useMember();
  const [tab, setTab] = useState<Tab>('profile');
  useEffect(() => {
    const t = new URLSearchParams(location.search).get('tab');
    if (TABS.some((x) => x.id === t)) setTab(t as Tab);
  }, []);
  const go = (t: Tab) => {
    setTab(t);
    const u = new URL(location.href);
    u.searchParams.set('tab', t);
    history.replaceState(null, '', u);
  };

  return (
    <>
      <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-4 lg:pb-12" data-testid="jobs-desk">
        <Link href="/jobs" className="mb-2 inline-flex items-center gap-1 text-sm font-bold text-brand">
          ← চাকরির বাজার
        </Link>
        <SectionHeader as="h1" gradient icon={<span className="text-2xl">🧾</span>} tileClassName="bg-sky-500/15 text-sky-300" title="আমার চাকরির ডেস্ক" subtitle="প্রোফাইল একবার বানান, এক ক্লিকে আবেদন করুন — অবস্থা আর বার্তা এখানেই দেখুন।" />
        {!member ? (
          <div className="mt-6 rounded-3xl border border-dashed border-line p-8 text-center">
            <p className="text-3xl" aria-hidden>🔐</p>
            <p className="mt-2 font-bold text-ink">চাকরির ডেস্ক দেখতে লগইন করুন</p>
            <Link href="/signin?returnTo=/jobs/me" className="btn-gradient mt-4 inline-flex min-h-11 items-center rounded-xl px-6 text-sm font-bold text-white">
              লগইন করুন
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
            {/* phones: scrolling pills · wide screens: a menu card on the left */}
            <nav className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 lg:hidden" aria-label="ডেস্কের অংশ">
              {TABS.map((t) => (
                <button key={t.id} onClick={() => go(t.id)} aria-pressed={tab === t.id} className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold transition ${tab === t.id ? 'bg-brand text-white shadow' : 'bg-overlay text-ink-soft hover:text-ink'}`} data-testid={`desk-tab-${t.id}`}>
                  {t.label}
                </button>
              ))}
            </nav>
            <aside className="hidden lg:sticky lg:top-28 lg:block">
              <div className="rounded-3xl border border-line bg-surface p-3">
                <p className="px-3 pb-2 pt-1 text-xs font-bold text-ink-soft">আমার ডেস্ক</p>
                <nav className="space-y-1" aria-label="ডেস্কের অংশ">
                  {TABS.map((t) => (
                    <button key={t.id} onClick={() => go(t.id)} aria-pressed={tab === t.id} className={`flex min-h-11 w-full items-center rounded-2xl px-3 text-left text-sm font-bold transition ${tab === t.id ? 'bg-brand/15 text-brand' : 'text-ink hover:bg-overlay'}`} data-testid={`desk-tab-side-${t.id}`}>
                      {t.label}
                    </button>
                  ))}
                </nav>
                <Link href="/jobs" className="btn-gradient mt-3 flex min-h-11 items-center justify-center rounded-2xl text-sm font-bold text-white">
                  🔍 চাকরি খুঁজুন
                </Link>
              </div>
            </aside>
            <div className="min-w-0">
              {tab === 'profile' && <Profile />}
              {tab === 'applied' && <Applied />}
              {tab === 'saved' && <Saved />}
              {tab === 'alerts' && <Alerts />}
              {tab === 'posts' && <Posts />}
            </div>
          </div>
        )}
      </main>
      <BottomNav />
    </>
  );
}

function useFetch<T>(what: string, extra = '') {
  const [d, setD] = useState<T | null>(null);
  const load = useCallback(() => {
    fetch(`/api/jobs/me?what=${what}${extra}`, { headers: hdr() })
      .then((r) => (r.ok ? r.json() : null))
      .then((x) => setD(x ?? ([] as unknown as T)))
      .catch(() => setD([] as unknown as T));
  }, [what, extra]);
  useEffect(load, [load]);
  return [d, load, setD] as const;
}

/* ---------- profile ---------- */

function Profile() {
  const [loaded, setLoaded] = useState(false);
  const [f, setF] = useState({ headline: '', education: '', skills: '', experience: '', expected_salary: '', about: '', visible: true });
  const [area, setArea] = useState<AreaValue>(NO_AREA);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/jobs/profile', { headers: hdr() })
      .then((r) => (r.ok ? r.json() : null))
      .then((p: JobProfile | null) => {
        if (p) {
          setF({ headline: p.headline, education: p.education, skills: p.skills, experience: p.experience, expected_salary: p.expected_salary, about: p.about, visible: p.visible });
          setArea({ division: p.division_id, district: p.district_id, upazila: p.upazila_id, union: null });
        }
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  async function save() {
    setBusy(true);
    setMsg(null);
    const res = await fetch('/api/jobs/profile', { method: 'PUT', headers: hdr(), body: JSON.stringify({ ...f, division_id: area.division, district_id: area.district, upazila_id: area.upazila }) }).catch(() => null);
    setBusy(false);
    const d = await res?.json().catch(() => ({}));
    setMsg(res?.ok ? { ok: true, text: '✅ প্রোফাইল সংরক্ষণ হয়েছে — এখন যেকোনো চাকরিতে এক ক্লিকে আবেদন করতে পারবেন' } : { ok: false, text: d?.error || 'সংরক্ষণ হয়নি' });
  }
  if (!loaded) return <div className="h-60 animate-pulse rounded-2xl bg-overlay" />;
  const L = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-ink-soft">{hint}</span>}
    </label>
  );
  const Card = ({ icon, title, sub, children }: { icon: string; title: string; sub?: string; children: React.ReactNode }) => (
    <section className="rounded-3xl border border-line bg-surface p-4 sm:p-6">
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-500/12 text-xl" aria-hidden>
          {icon}
        </span>
        <div className="min-w-0">
          <h3 className="font-extrabold text-ink">{title}</h3>
          {sub && <p className="text-xs text-ink-soft">{sub}</p>}
        </div>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
  return (
    <div className="space-y-4" data-testid="job-profile-form">
      <p className="flex items-start gap-2 rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm text-ink">
        <span aria-hidden>🔒</span>
        <span>নিয়োগকর্তা শুধু এই তথ্য দেখবেন। আপনার ফোন নম্বর বা ইমেইল কখনো দেখানো হয় না।</span>
      </p>
      <Card icon="🪪" title="পরিচয়" sub="নিয়োগকর্তা প্রথমে এটাই দেখবেন">
        <L label="এক লাইনে পরিচয়">
          <input value={f.headline} onChange={(e) => setF({ ...f, headline: e.target.value })} maxLength={80} placeholder="যেমন: এইচএসসি পাশ, গাড়ি চালক / হিসাব সহকারী" className={inputCls} data-testid="pf-headline" />
        </L>
        <L label="প্রত্যাশিত বেতন">
          <input value={f.expected_salary} onChange={(e) => setF({ ...f, expected_salary: e.target.value })} maxLength={60} placeholder="যেমন: ১৫,০০০ ৳ / আলোচনা সাপেক্ষে" className={inputCls} />
        </L>
      </Card>
      <Card icon="🎓" title="শিক্ষা ও দক্ষতা">
        <div className="grid gap-4 sm:grid-cols-2">
          <L label="শিক্ষাগত যোগ্যতা">
            <input value={f.education} onChange={(e) => setF({ ...f, education: e.target.value })} maxLength={200} placeholder="যেমন: এইচএসসি (২০২২), ময়মনসিংহ কলেজ" className={inputCls} data-testid="pf-education" />
          </L>
          <L label="দক্ষতা" hint="কমা দিয়ে আলাদা করুন">
            <input value={f.skills} onChange={(e) => setF({ ...f, skills: e.target.value })} maxLength={300} placeholder="যেমন: কম্পিউটার, ড্রাইভিং, হিসাব, ইংরেজি" className={inputCls} />
          </L>
        </div>
      </Card>
      <Card icon="💼" title="অভিজ্ঞতা ও পরিচিতি">
        <L label="অভিজ্ঞতা" hint={`${f.experience.length}/৬০০`}>
          <textarea value={f.experience} onChange={(e) => setF({ ...f, experience: e.target.value })} rows={4} maxLength={600} placeholder="কোথায়, কতদিন, কী কাজ" className={inputCls} />
        </L>
        <L label="নিজের সম্পর্কে (ঐচ্ছিক)">
          <textarea value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} rows={3} maxLength={800} className={inputCls} />
        </L>
      </Card>
      <Card icon="📍" title="কোন এলাকায় কাজ করতে চান" sub="এই এলাকার চাকরি আগে দেখানো হবে">
        <AreaFilter value={area} onChange={setArea} depth="upazila" allLabel="বাছুন —" compact />
      </Card>
      <section className="rounded-3xl border border-line bg-surface p-4 sm:p-6">
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" checked={f.visible} onChange={(e) => setF({ ...f, visible: e.target.checked })} className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-brand)]" />
          <span className="text-sm font-semibold text-ink">
            আবেদন করলে নিয়োগকর্তা আমার প্রোফাইলের বিস্তারিত দেখতে পারবেন
            <span className="mt-0.5 block text-xs font-normal text-ink-soft">বন্ধ করলে শুধু আপনার নাম আর বার্তা যাবে।</span>
          </span>
        </label>
      </section>
      <div className="sticky bottom-24 z-10 space-y-2 rounded-3xl border border-line bg-surface/95 p-3 shadow-lg backdrop-blur lg:bottom-4">
        {msg && <p className={`rounded-xl px-3 py-2 text-sm font-semibold ${msg.ok ? 'bg-emerald-500/12 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>{msg.text}</p>}
        <button onClick={save} disabled={busy} className="btn-gradient min-h-12 w-full rounded-2xl text-sm font-bold text-white disabled:opacity-60" data-testid="pf-save">
          {busy ? 'সংরক্ষণ হচ্ছে…' : 'প্রোফাইল সংরক্ষণ করুন'}
        </button>
      </div>
    </div>
  );
}

/* ---------- applied ---------- */

const STATUS_TONE: Record<AppStatus, string> = {
  sent: 'bg-sky-500/15 text-sky-500',
  shortlisted: 'bg-amber-500/15 text-amber-500',
  rejected: 'bg-overlay text-ink-soft',
  hired: 'bg-emerald-600 text-white',
  withdrawn: 'bg-overlay text-ink-soft',
};

function Applied() {
  const [rows, load] = useFetch<Application[]>('applied');
  async function wd(id: number) {
    if (!confirm('আবেদন প্রত্যাহার করবেন?')) return;
    await fetch(`/api/jobs/apply?id=${id}`, { method: 'DELETE', headers: hdr() });
    load();
  }
  if (!rows) return <div className="h-40 animate-pulse rounded-2xl bg-overlay" />;
  if (!rows.length)
    return (
      <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-ink-soft">
        এখনো কোথাও আবেদন করেননি। <Link href="/jobs" className="font-bold text-brand underline">চাকরি খুঁজুন</Link>
      </p>
    );
  return (
    <ul className="space-y-2.5">
      {rows.map((a) => (
        <li key={a.id} className="rounded-2xl border border-line bg-surface p-4" data-testid="applied-row">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-bold text-ink">{a.listing_title}</p>
              <p className="text-xs text-ink-soft">আবেদন: {timeAgoBn(a.created_at)}</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS_TONE[a.status]}`}>{APP_STATUS_BN[a.status]}</span>
          </div>
          {a.employer_note && <p className="mt-2 rounded-xl bg-overlay px-3 py-2 text-sm text-ink">নিয়োগকর্তার বার্তা: “{a.employer_note}”</p>}
          {(a.status === 'sent' || a.status === 'shortlisted') && (
            <button onClick={() => wd(a.id)} className="mt-2 text-xs font-bold text-red-500">
              আবেদন প্রত্যাহার
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

/* ---------- saved ---------- */

function Saved() {
  const [rows] = useFetch<Listing[]>('saved');
  const [open, setOpen] = useState<Listing | null>(null);
  if (!rows) return <div className="h-40 animate-pulse rounded-2xl bg-overlay" />;
  if (!rows.length) return <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-ink-soft">কোনো চাকরি সেভ করা নেই — চাকরির বিস্তারিতে “🔖 সেভ করুন” চাপুন।</p>;
  return (
    <>
      <div className="grid gap-3 md:grid-cols-2">
        {rows.map((l) => (
          <ListingCard key={l.id} l={l} onOpen={setOpen} />
        ))}
      </div>
      {open && <ListingDetail l={open} onClose={() => setOpen(null)} />}
    </>
  );
}

/* ---------- alerts ---------- */

function Alerts() {
  const [rows, load] = useFetch<JobAlert[]>('alerts');
  const [area, setArea] = useState<AreaValue>(NO_AREA);
  const [cat, setCat] = useState('');
  const [msg, setMsg] = useState('');
  async function add() {
    setMsg('');
    const res = await fetch('/api/jobs/alerts', { method: 'POST', headers: hdr(), body: JSON.stringify({ category: cat || null, division_id: area.division, district_id: area.district, upazila_id: area.upazila }) }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    if (!res?.ok) return setMsg(d?.error || 'হয়নি');
    setCat('');
    load();
  }
  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-3xl border border-line bg-surface p-4">
        <p className="text-sm font-bold text-ink">🔔 নতুন চাকরি এলেই নোটিফিকেশন পান</p>
        <AreaFilter value={area} onChange={setArea} depth="upazila" allLabel="বাছুন —" compact />
        <select value={cat} onChange={(e) => setCat(e.target.value)} className={inputCls} aria-label="ধরন">
          <option value="">সব ধরনের চাকরি</option>
          {KINDS.job.categories.map((c) => (
            <option key={c.key} value={c.key}>
              {c.emoji} {c.key}
            </option>
          ))}
        </select>
        {msg && <p className="text-sm font-semibold text-red-500">{msg}</p>}
        <button onClick={add} disabled={!area.district} className="min-h-11 w-full rounded-xl bg-brand text-sm font-bold text-white disabled:opacity-40" data-testid="alert-add">
          ＋ অ্যালার্ট যোগ করুন
        </button>
      </div>
      <ul className="space-y-2">
        {(rows ?? []).map((a) => (
          <li key={a.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
            <span className="min-w-0 flex-1 text-sm text-ink">
              📍 <b>{a.area_label}</b> · {a.category ?? 'সব ধরন'}
            </span>
            <button onClick={async () => (await fetch(`/api/jobs/alerts?id=${a.id}`, { method: 'DELETE', headers: hdr() }), load())} className="text-xs font-bold text-red-500">
              মুছুন
            </button>
          </li>
        ))}
        {rows && !rows.length && <li className="text-center text-sm text-ink-soft">কোনো অ্যালার্ট নেই (সর্বোচ্চ ৫টা)</li>}
      </ul>
    </div>
  );
}

/* ---------- my posts + applicants ---------- */

function Posts() {
  const [posts] = useFetch<Listing[]>('posts');
  const [listing, setListing] = useState<number | null>(null);
  const [rows, setRows] = useState<Application[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const load = useCallback(
    (cursor?: string | null, append = false) => {
      fetch(`/api/jobs/me?what=applicants${listing ? `&listing=${listing}` : ''}${cursor ? `&cursor=${cursor}` : ''}`, { headers: hdr() })
        .then((r) => (r.ok ? r.json() : { rows: [], next: null }))
        .then((d) => {
          setRows((c) => (append ? [...(c ?? []), ...(d.rows ?? [])] : d.rows ?? []));
          setNext(d.next ?? null);
        })
        .catch(() => setRows([]));
    },
    [listing]
  );
  useEffect(() => {
    setRows(null);
    load();
  }, [load]);

  async function decide(a: Application, status: AppStatus) {
    const message = status === 'sent' ? '' : (prompt(status === 'rejected' ? 'ছোট একটা বার্তা (ঐচ্ছিক):' : 'আবেদনকারীর জন্য ছোট বার্তা (যেমন কবে কোথায় আসবেন; ফোন নম্বর নয়):') ?? '');
    const res = await fetch(`/api/jobs/applications/${a.id}`, { method: 'PATCH', headers: hdr(), body: JSON.stringify({ status, message }) }).catch(() => null);
    if (res?.ok) setRows((c) => (c ?? []).map((x) => (x.id === a.id ? { ...x, status, employer_note: message } : x)));
    else alert((await res?.json().catch(() => ({})))?.error || 'হয়নি');
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-line bg-surface p-3">
        <p className="mb-2 text-xs font-bold text-ink-soft">আমার চাকরির পোস্ট</p>
        <div className="flex flex-wrap gap-1.5">
          <button onClick={() => setListing(null)} aria-pressed={listing === null} className={`rounded-full px-3 py-1.5 text-xs font-bold ${listing === null ? 'bg-brand text-white' : 'bg-overlay text-ink-soft'}`}>
            সব আবেদন
          </button>
          {(posts ?? []).map((p) => (
            <button key={p.id} onClick={() => setListing(p.id)} aria-pressed={listing === p.id} className={`max-w-[16rem] truncate rounded-full px-3 py-1.5 text-xs font-bold ${listing === p.id ? 'bg-brand text-white' : 'bg-overlay text-ink-soft'}`}>
              {p.title} {p.status !== 'approved' && `(${p.status === 'pending' ? 'অনুমোদনের অপেক্ষায়' : 'বাতিল'})`}
            </button>
          ))}
        </div>
        {posts && !posts.length && (
          <p className="mt-2 text-sm text-ink-soft">
            কোনো চাকরির পোস্ট নেই। <Link href="/jobs" className="font-bold text-brand underline">চাকরি পোস্ট করুন</Link>
          </p>
        )}
      </div>
      {rows === null ? (
        <div className="h-32 animate-pulse rounded-2xl bg-overlay" />
      ) : !rows.length ? (
        <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-ink-soft">এখনো কোনো আবেদন আসেনি।</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((a) => (
            <li key={a.id} className="rounded-2xl border border-line bg-surface p-4" data-testid="applicant-row">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-ink">{a.applicant_name ?? 'সদস্য'}</p>
                  <p className="text-xs text-ink-soft">
                    আবেদন: {a.listing_title} · {timeAgoBn(a.created_at)}
                  </p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS_TONE[a.status]}`}>{APP_STATUS_BN[a.status]}</span>
              </div>
              {a.profile ? (
                <dl className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
                  {([['পরিচয়', a.profile.headline], ['শিক্ষা', a.profile.education], ['দক্ষতা', a.profile.skills], ['অভিজ্ঞতা', a.profile.experience], ['প্রত্যাশিত বেতন', a.profile.expected_salary], ['এলাকা', a.profile.area_label]] as [string, string][])
                    .filter(([, v]) => v)
                    .map(([k, v]) => (
                      <div key={k} className="rounded-xl bg-overlay px-3 py-2">
                        <dt className="text-[11px] font-semibold text-ink-soft">{k}</dt>
                        <dd className="break-words text-ink">{v}</dd>
                      </div>
                    ))}
                </dl>
              ) : (
                <p className="mt-2 text-xs text-ink-soft">প্রোফাইল দেখানো নেই।</p>
              )}
              {a.note && <p className="mt-2 rounded-xl bg-sky-500/10 px-3 py-2 text-sm text-ink">বার্তা: “{a.note}”</p>}
              {a.status !== 'withdrawn' && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button onClick={() => decide(a, 'shortlisted')} className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white" data-testid="app-shortlist">
                    ⭐ বাছাই
                  </button>
                  <button onClick={() => decide(a, 'hired')} className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white" data-testid="app-hire">
                    🎉 নিয়োগ
                  </button>
                  <button onClick={() => decide(a, 'rejected')} className="rounded-xl border border-line px-3 py-1.5 text-xs font-bold text-ink-soft">
                    ✕ বাদ
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {next && (
        <button onClick={() => load(next, true)} className="min-h-11 w-full rounded-xl border border-line text-sm font-bold text-ink hover:bg-overlay">
          আরও দেখুন
        </button>
      )}
    </div>
  );
}
