import { getSupabase } from './supabase';
import { demoDb } from './members-fallback';
import { areaFor, cleanText, getListing, hasContact, updateListing } from './listings';
import { createNotification } from './push';
import type { Application, AppStatus, JobAlert, JobMeta, JobProfile } from './jobs-types';
import type { Listing } from './listings-types';

/**
 * চাকরির বাজার v2 (schema-v37-jobs.sql): the member's job profile, in-site applications, job alerts,
 * saved jobs and reports. Every list is keyset-paged or limited, every lookup is on an indexed column,
 * and nobody's phone number or email is ever shown — employers see the profile, and reply through the app.
 */

export class JobError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}
const NEED_SQL = new JobError('চাকরির টেবিল নেই — Supabase SQL Editor-এ supabase/schema-v37-jobs.sql চালান', 503);
const missing = (e: { code?: string } | null) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || e.code === 'PGRST202');
const NO_CONTACT = 'ফোন নম্বর বা ইমেইল লিখবেন না — যোগাযোগ অ্যাপের মধ্য দিয়েই হবে';

/* ---------- demo store (no database only) ---------- */

type Save = { member_id: number; listing_id: number };
type Rep = { id: number; listing_id: number; reporter_id: number; reason: string; created_at: string };
type Demo = { profiles: Map<number, JobProfile>; apps: Application[]; alerts: JobAlert[]; saves: Save[]; reports: Rep[]; seq: number };
const g = globalThis as unknown as { __jkJobs?: Demo };
function demo(): Demo {
  return (g.__jkJobs ??= { profiles: new Map(), apps: [], alerts: [], saves: [], reports: [], seq: 0 });
}

async function names(ids: (number | null | undefined)[]): Promise<Map<number, string>> {
  const want = [...new Set(ids.filter((x): x is number => typeof x === 'number'))];
  const out = new Map<number, string>();
  if (!want.length) return out;
  const supa = getSupabase();
  if (supa) {
    const { data } = await supa.from('members').select('id,name').in('id', want.slice(0, 200));
    for (const r of (data ?? []) as { id: number; name: string }[]) out.set(r.id, r.name);
  } else for (const m of demoDb().members) if (want.includes(m.id)) out.set(m.id, m.name);
  return out;
}

/* ============ profile ============ */

const P_COLS = 'member_id,headline,education,skills,experience,expected_salary,about,division_id,district_id,upazila_id,area_label,visible,updated_at';

export async function getProfile(memberId: number): Promise<JobProfile | null> {
  const supa = getSupabase();
  if (!supa) return demo().profiles.get(memberId) ?? null;
  const { data, error } = await supa.from('job_profiles').select(P_COLS).eq('member_id', memberId).maybeSingle();
  if (error) {
    if (missing(error)) throw NEED_SQL;
    return null;
  }
  return (data as JobProfile) ?? null;
}

export async function saveProfile(memberId: number, b: Record<string, unknown>): Promise<JobProfile> {
  const f = (k: string, n: number) => cleanText(b[k], n);
  const row = {
    member_id: memberId,
    headline: f('headline', 80),
    education: f('education', 200),
    skills: f('skills', 300),
    experience: f('experience', 600),
    expected_salary: f('expected_salary', 60),
    about: f('about', 800),
    visible: b.visible !== false,
    updated_at: new Date().toISOString(),
  };
  if (hasContact(Object.values(row).join(' '))) throw new JobError(NO_CONTACT);
  if (!row.headline && !row.education && !row.skills && !row.experience) throw new JobError('অন্তত শিক্ষা, দক্ষতা বা অভিজ্ঞতার একটা লিখুন');
  const n = (v: unknown) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);
  const area = await areaFor(n(b.division_id), n(b.district_id), n(b.upazila_id), null);
  const full: JobProfile = { ...row, division_id: area.division_id, district_id: area.district_id, upazila_id: area.upazila_id, area_label: area.area_label };
  const supa = getSupabase();
  if (!supa) {
    demo().profiles.set(memberId, full);
    return full;
  }
  const { error } = await supa.from('job_profiles').upsert(full);
  if (error) {
    if (missing(error)) throw NEED_SQL;
    throw new JobError('সংরক্ষণ করা যায়নি', 500);
  }
  return full;
}

/* ============ apply ============ */

const A_COLS = 'id,listing_id,applicant_id,employer_id,note,status,employer_note,created_at';

async function appOf(listingId: number, applicantId: number): Promise<Application | null> {
  const supa = getSupabase();
  if (!supa) return demo().apps.find((a) => a.listing_id === listingId && a.applicant_id === applicantId) ?? null;
  const { data } = await supa.from('job_applications').select(A_COLS).eq('listing_id', listingId).eq('applicant_id', applicantId).maybeSingle();
  return (data as Application) ?? null;
}

export async function apply(listingId: number, applicantId: number, noteRaw: unknown): Promise<Application> {
  const l = await getListing(listingId);
  if (!l || l.kind !== 'job' || l.status !== 'approved') throw new JobError('চাকরিটি পাওয়া যায়নি', 404);
  if (l.expires_at && +new Date(l.expires_at) < Date.now()) throw new JobError('আবেদনের সময় শেষ');
  if (l.member_id === applicantId) throw new JobError('নিজের পোস্ট করা চাকরিতে আবেদন করা যায় না');
  const profile = await getProfile(applicantId);
  if (!profile) throw new JobError('আগে আপনার চাকরির প্রোফাইল তৈরি করুন (শিক্ষা, দক্ষতা, অভিজ্ঞতা)', 409);
  const note = cleanText(noteRaw, 500);
  if (hasContact(note)) throw new JobError(NO_CONTACT);
  const row = { listing_id: listingId, applicant_id: applicantId, employer_id: l.member_id, note, status: 'sent' as AppStatus, employer_note: '' };
  const supa = getSupabase();
  let saved: Application;
  if (!supa) {
    const d = demo();
    if (d.apps.some((a) => a.listing_id === listingId && a.applicant_id === applicantId)) throw new JobError('আপনি আগেই আবেদন করেছেন', 409);
    saved = { ...row, id: ++d.seq, created_at: new Date().toISOString() };
    d.apps.unshift(saved);
  } else {
    const since = new Date(Date.now() - 864e5).toISOString();
    const { count } = await supa.from('job_applications').select('id', { count: 'exact', head: true }).eq('applicant_id', applicantId).gte('created_at', since);
    if ((count ?? 0) >= 30) throw new JobError('আজ আর আবেদন করা যাবে না — কাল আবার চেষ্টা করুন', 429);
    const { data, error } = await supa.from('job_applications').insert(row).select(A_COLS).single();
    if (error) {
      if (error.code === '23505') throw new JobError('আপনি আগেই আবেদন করেছেন', 409);
      if (missing(error)) throw NEED_SQL;
      throw new JobError('আবেদন পাঠানো যায়নি', 500);
    }
    saved = data as Application;
  }
  if (l.member_id)
    await createNotification({ title: '📨 আপনার চাকরিতে নতুন আবেদন', body: l.title.slice(0, 100), url: '/jobs/me?tab=posts', kind: 'job', member_id: l.member_id }).catch(() => null);
  return saved;
}

export async function withdraw(appId: number, memberId: number): Promise<void> {
  const supa = getSupabase();
  if (!supa) {
    const a = demo().apps.find((x) => x.id === appId && x.applicant_id === memberId);
    if (!a) throw new JobError('পাওয়া যায়নি', 404);
    a.status = 'withdrawn';
    return;
  }
  const { error } = await supa.from('job_applications').update({ status: 'withdrawn', updated_at: new Date().toISOString() }).eq('id', appId).eq('applicant_id', memberId);
  if (error) throw new JobError('হয়নি', 500);
}

/** The applicant's own applications, newest first. */
export async function myApplications(memberId: number): Promise<Application[]> {
  const supa = getSupabase();
  let rows: Application[];
  if (!supa) rows = demo().apps.filter((a) => a.applicant_id === memberId);
  else {
    const { data, error } = await supa.from('job_applications').select(A_COLS).eq('applicant_id', memberId).order('id', { ascending: false }).limit(100);
    if (error) {
      if (missing(error)) throw NEED_SQL;
      return [];
    }
    rows = (data ?? []) as Application[];
  }
  const titles = new Map<number, string>();
  await Promise.all([...new Set(rows.map((r) => r.listing_id))].map(async (id) => titles.set(id, (await getListing(id))?.title ?? 'চাকরি')));
  return rows.map((r) => ({ ...r, listing_title: titles.get(r.listing_id) }));
}

/** Applicants of the member's own job posts (with their profile — never phone or email). */
export async function applicantsFor(ownerId: number, listingId: number | null, cursor: number | null): Promise<{ rows: Application[]; next: string | null }> {
  const LIM = 30;
  const supa = getSupabase();
  let rows: Application[];
  if (!supa) rows = demo().apps.filter((a) => a.employer_id === ownerId && (!listingId || a.listing_id === listingId) && (!cursor || a.id < cursor)).sort((a, b) => b.id - a.id).slice(0, LIM + 1);
  else {
    let q = supa.from('job_applications').select(A_COLS).eq('employer_id', ownerId).neq('status', 'withdrawn');
    if (listingId) q = q.eq('listing_id', listingId);
    if (cursor) q = q.lt('id', cursor);
    const { data, error } = await q.order('id', { ascending: false }).limit(LIM + 1);
    if (error) {
      if (missing(error)) throw NEED_SQL;
      return { rows: [], next: null };
    }
    rows = (data ?? []) as Application[];
  }
  const page = rows.slice(0, LIM);
  const ids = [...new Set(page.map((r) => r.applicant_id))];
  const nm = await names(ids);
  const profiles = new Map<number, JobProfile>();
  if (ids.length) {
    if (!supa) for (const id of ids) {
      const p = demo().profiles.get(id);
      if (p) profiles.set(id, p);
    }
    else {
      const { data } = await supa.from('job_profiles').select(P_COLS).in('member_id', ids);
      for (const p of (data ?? []) as JobProfile[]) profiles.set(p.member_id, p);
    }
  }
  const titles = new Map<number, string>();
  await Promise.all([...new Set(page.map((r) => r.listing_id))].map(async (id) => titles.set(id, (await getListing(id))?.title ?? 'চাকরি')));
  return {
    rows: page.map((r) => {
      const p = profiles.get(r.applicant_id) ?? null;
      return { ...r, listing_title: titles.get(r.listing_id), applicant_name: nm.get(r.applicant_id) ?? null, profile: p && p.visible ? p : p ? { ...p, headline: '', education: '', skills: '', experience: '', about: '', expected_salary: '' } : null };
    }),
    next: rows.length > LIM ? String(page[page.length - 1].id) : null,
  };
}

/** The employer shortlists / rejects / hires, with an optional short message the applicant sees. */
export async function decide(appId: number, ownerId: number, status: unknown, msgRaw: unknown): Promise<Application> {
  const next = String(status) as AppStatus;
  if (!['shortlisted', 'rejected', 'hired', 'sent'].includes(next)) throw new JobError('ভুল অবস্থা');
  const employer_note = cleanText(msgRaw, 400);
  if (hasContact(employer_note)) throw new JobError(NO_CONTACT);
  const supa = getSupabase();
  let a: Application | undefined;
  if (!supa) a = demo().apps.find((x) => x.id === appId);
  else a = ((await supa.from('job_applications').select(A_COLS).eq('id', appId).maybeSingle()).data as Application) ?? undefined;
  if (!a || a.employer_id !== ownerId) throw new JobError('পাওয়া যায়নি', 404);
  if (a.status === 'withdrawn') throw new JobError('আবেদনকারী আবেদন প্রত্যাহার করেছেন');
  if (!supa) Object.assign(a, { status: next, employer_note });
  else {
    const { error } = await supa.from('job_applications').update({ status: next, employer_note, updated_at: new Date().toISOString() }).eq('id', appId);
    if (error) throw new JobError('হয়নি', 500);
  }
  const l = await getListing(a.listing_id);
  const text = ({ withdrawn: '', shortlisted: '⭐ আপনি বাছাই তালিকায় আছেন', rejected: 'এবার আপনার আবেদন গ্রহণ হয়নি', hired: '🎉 অভিনন্দন! আপনাকে নিয়োগ দেওয়া হয়েছে', sent: '' } as Record<string, string>)[next];
  if (text) await createNotification({ title: text, body: `${l?.title ?? 'চাকরি'}${employer_note ? ` — ${employer_note.slice(0, 80)}` : ''}`, url: '/jobs/me?tab=applied', kind: 'job', member_id: a.applicant_id }).catch(() => null);
  return { ...a, status: next, employer_note };
}

/* ============ saved + report ============ */

export async function toggleSave(listingId: number, memberId: number): Promise<boolean> {
  const l = await getListing(listingId);
  if (!l || l.kind !== 'job') throw new JobError('পাওয়া যায়নি', 404);
  const supa = getSupabase();
  if (!supa) {
    const d = demo();
    const i = d.saves.findIndex((s) => s.member_id === memberId && s.listing_id === listingId);
    if (i >= 0) {
      d.saves.splice(i, 1);
      return false;
    }
    d.saves.push({ member_id: memberId, listing_id: listingId });
    return true;
  }
  const { data } = await supa.from('job_saves').select('listing_id').eq('member_id', memberId).eq('listing_id', listingId).maybeSingle();
  if (data) {
    await supa.from('job_saves').delete().eq('member_id', memberId).eq('listing_id', listingId);
    return false;
  }
  const { error } = await supa.from('job_saves').insert({ member_id: memberId, listing_id: listingId });
  if (error) {
    if (missing(error)) throw NEED_SQL;
    throw new JobError('হয়নি', 500);
  }
  return true;
}

export async function savedJobs(memberId: number): Promise<Listing[]> {
  const supa = getSupabase();
  let ids: number[];
  if (!supa) ids = demo().saves.filter((s) => s.member_id === memberId).map((s) => s.listing_id);
  else {
    const { data, error } = await supa.from('job_saves').select('listing_id').eq('member_id', memberId).order('created_at', { ascending: false }).limit(100);
    if (error) {
      if (missing(error)) throw NEED_SQL;
      return [];
    }
    ids = ((data ?? []) as { listing_id: number }[]).map((r) => r.listing_id);
  }
  const rows = await Promise.all(ids.map((id) => getListing(id)));
  return rows.filter((l): l is Listing => !!l && l.status === 'approved');
}

/** Report a suspicious job. Three different members' reports send it back to the admin's pending list. */
export async function reportListing(listingId: number, reporterId: number, reasonRaw: unknown): Promise<{ hidden: boolean }> {
  const l = await getListing(listingId);
  if (!l) throw new JobError('পাওয়া যায়নি', 404);
  if (l.member_id === reporterId) throw new JobError('নিজের পোস্ট রিপোর্ট করা যায় না');
  const reason = cleanText(reasonRaw, 200);
  const supa = getSupabase();
  let count = 0;
  if (!supa) {
    const d = demo();
    if (!d.reports.some((r) => r.listing_id === listingId && r.reporter_id === reporterId)) d.reports.unshift({ id: ++d.seq, listing_id: listingId, reporter_id: reporterId, reason, created_at: new Date().toISOString() });
    count = d.reports.filter((r) => r.listing_id === listingId).length;
  } else {
    const { error } = await supa.from('listing_reports').upsert({ listing_id: listingId, reporter_id: reporterId, reason }, { onConflict: 'listing_id,reporter_id' });
    if (error) {
      if (missing(error)) throw NEED_SQL;
      throw new JobError('হয়নি', 500);
    }
    const r = await supa.from('listing_reports').select('id', { count: 'exact', head: true }).eq('listing_id', listingId);
    count = r.count ?? 0;
  }
  if (count >= 3 && l.status === 'approved') {
    await updateListing(listingId, { status: 'pending' });
    return { hidden: true };
  }
  return { hidden: false };
}

export async function recentReports(limit = 40): Promise<{ id: number; listing_id: number; title: string; reason: string; reporter: string | null; created_at: string; reports: number }[]> {
  const supa = getSupabase();
  let rows: Rep[];
  if (!supa) rows = demo().reports.slice(0, limit);
  else {
    const { data, error } = await supa.from('listing_reports').select('id,listing_id,reporter_id,reason,created_at').order('id', { ascending: false }).limit(limit);
    if (error) {
      if (missing(error)) throw NEED_SQL;
      return [];
    }
    rows = (data ?? []) as Rep[];
  }
  const nm = await names(rows.map((r) => r.reporter_id));
  const per = new Map<number, number>();
  for (const r of rows) per.set(r.listing_id, (per.get(r.listing_id) ?? 0) + 1);
  const titles = new Map<number, string>();
  await Promise.all([...new Set(rows.map((r) => r.listing_id))].map(async (id) => titles.set(id, (await getListing(id))?.title ?? '(মোছা)')));
  return rows.map((r) => ({ id: r.id, listing_id: r.listing_id, title: titles.get(r.listing_id) ?? '', reason: r.reason, reporter: nm.get(r.reporter_id) ?? null, created_at: r.created_at, reports: per.get(r.listing_id) ?? 1 }));
}

/* ============ job alerts ============ */

export async function myAlerts(memberId: number): Promise<JobAlert[]> {
  const supa = getSupabase();
  if (!supa) return demo().alerts.filter((a) => a.member_id === memberId);
  const { data, error } = await supa.from('job_alerts').select('id,member_id,category,division_id,district_id,upazila_id,area_label').eq('member_id', memberId).order('id', { ascending: false }).limit(20);
  if (error) {
    if (missing(error)) throw NEED_SQL;
    return [];
  }
  return (data ?? []) as JobAlert[];
}

export async function addAlert(memberId: number, b: Record<string, unknown>): Promise<JobAlert> {
  const n = (v: unknown) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);
  const area = await areaFor(n(b.division_id), n(b.district_id), n(b.upazila_id), null);
  if (!area.district_id) throw new JobError('এলাকা বাছুন (অন্তত জেলা)');
  const { KINDS } = await import('./listings-types');
  const cat = typeof b.category === 'string' && KINDS.job.categories.some((c) => c.key === b.category) ? b.category : null;
  const row = { member_id: memberId, category: cat, division_id: area.division_id, district_id: area.district_id, upazila_id: area.upazila_id, area_label: area.area_label };
  const supa = getSupabase();
  if (!supa) {
    const d = demo();
    if (d.alerts.filter((a) => a.member_id === memberId).length >= 5) throw new JobError('সর্বোচ্চ ৫টা অ্যালার্ট');
    const a: JobAlert = { ...row, id: ++d.seq };
    d.alerts.push(a);
    return a;
  }
  const { count } = await supa.from('job_alerts').select('id', { count: 'exact', head: true }).eq('member_id', memberId);
  if ((count ?? 0) >= 5) throw new JobError('সর্বোচ্চ ৫টা অ্যালার্ট');
  const { data, error } = await supa.from('job_alerts').insert(row).select('id,member_id,category,division_id,district_id,upazila_id,area_label').single();
  if (error) {
    if (missing(error)) throw NEED_SQL;
    throw new JobError('সংরক্ষণ করা যায়নি', 500);
  }
  return data as JobAlert;
}

export async function removeAlert(id: number, memberId: number): Promise<void> {
  const supa = getSupabase();
  if (!supa) {
    const d = demo();
    d.alerts = d.alerts.filter((a) => !(a.id === id && a.member_id === memberId));
    return;
  }
  await supa.from('job_alerts').delete().eq('id', id).eq('member_id', memberId);
}

/** A job just went live: tell members whose alert matches its area (up to 500, in the background of the approval). */
export async function notifyMatchingAlerts(l: Listing): Promise<number> {
  if (l.kind !== 'job' || l.status !== 'approved' || !l.district_id) return 0;
  const supa = getSupabase();
  let subs: { member_id: number; category: string | null; upazila_id: number | null }[];
  if (!supa) subs = demo().alerts.filter((a) => a.district_id === l.district_id);
  else {
    const { data } = await supa.from('job_alerts').select('member_id,category,upazila_id').eq('district_id', l.district_id).limit(2000);
    subs = (data ?? []) as typeof subs;
  }
  const hit = [...new Set(subs.filter((s) => (!s.category || s.category === l.category) && (!s.upazila_id || s.upazila_id === l.upazila_id) && s.member_id !== l.member_id).map((s) => s.member_id))].slice(0, 500);
  await Promise.all(hit.map((id) => createNotification({ title: `💼 নতুন চাকরি: ${l.title}`.slice(0, 100), body: `${l.area_label}${(l.extra as Record<string, unknown>)?.org ? ` · ${(l.extra as Record<string, unknown>).org}` : ''}`, url: '/jobs', kind: 'job', member_id: id }).catch(() => null)));
  return hit.length;
}

/* ============ detail-sheet meta ============ */

export async function jobMeta(listingId: number, viewer: number | null): Promise<JobMeta> {
  const l = await getListing(listingId);
  if (!l || l.kind !== 'job' || l.status !== 'approved') throw new JobError('পাওয়া যায়নি', 404);
  const out: JobMeta = { applied: null, saved: false, reported: false, is_owner: !!viewer && viewer === l.member_id, has_profile: false, applicants: null, employer: null };
  const supa = getSupabase();
  const jobs: Promise<unknown>[] = [];
  if (l.member_id) {
    jobs.push(
      (async () => {
        const nm = await names([l.member_id]);
        let verified = false;
        if (!supa) verified = false;
        else verified = !!(await supa.from('agro_verified').select('member_id').eq('member_id', l.member_id!).maybeSingle()).data;
        out.employer = { name: nm.get(l.member_id!) ?? null, verified };
      })()
    );
  }
  if (viewer) {
    jobs.push(appOf(listingId, viewer).then((a) => (out.applied = a && a.status !== 'withdrawn' ? a : null)));
    jobs.push(getProfile(viewer).then((p) => (out.has_profile = !!p)).catch(() => undefined));
    if (!supa) {
      out.saved = demo().saves.some((s) => s.member_id === viewer && s.listing_id === listingId);
      out.reported = demo().reports.some((r) => r.reporter_id === viewer && r.listing_id === listingId);
    } else {
      jobs.push(Promise.resolve(supa.from('job_saves').select('listing_id').eq('member_id', viewer).eq('listing_id', listingId).maybeSingle()).then((r) => (out.saved = !!r.data)));
      jobs.push(Promise.resolve(supa.from('listing_reports').select('id').eq('reporter_id', viewer).eq('listing_id', listingId).maybeSingle()).then((r) => (out.reported = !!r.data)));
    }
    if (out.is_owner) {
      if (!supa) out.applicants = demo().apps.filter((a) => a.listing_id === listingId && a.status !== 'withdrawn').length;
      else jobs.push(Promise.resolve(supa.from('job_applications').select('id', { count: 'exact', head: true }).eq('listing_id', listingId).neq('status', 'withdrawn')).then((r) => (out.applicants = r.count ?? 0)));
    }
  }
  await Promise.all(jobs);
  return out;
}

/** A member's own job posts (any status), for the "আমার পোস্ট" tab. */
export async function myJobPosts(memberId: number): Promise<Listing[]> {
  const supa = getSupabase();
  if (!supa) {
    const { listListings } = await import('./listings');
    return (await listListings({ kind: 'job', status: 'all', limit: 60 })).rows.filter((r) => r.member_id === memberId);
  }
  const { data } = await supa.from('listings').select('id,kind,status,category,title,body,image,link,division_id,district_id,upazila_id,union_id,area_label,extra,member_id,by_admin,featured,expires_at,created_at').eq('member_id', memberId).eq('kind', 'job').order('id', { ascending: false }).limit(60);
  return (data ?? []) as Listing[];
}
