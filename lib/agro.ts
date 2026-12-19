import { getSupabase } from './supabase';
import { demoDb } from './members-fallback';
import { areaFor, cleanText, getListing, hasContact } from './listings';
import { createNotification, sendBroadcast } from './push';
import type { AgroAlert, AgroMeta, Answer, Booking, MyAgroHub, Question, SellerInfo } from './agro-types';
import { QA_TOPICS } from './agro-types';
import type { Listing } from './listings-types';

/**
 * এগ্রো বিজনেস হাব extras (schema-v34-agro-hub.sql): কৃষি পরামর্শ প্রশ্নোত্তর, যন্ত্র ভাড়ার
 * বুকিং, মৌসুমি সতর্কবার্তা, যৌথ বিক্রিতে যোগ দেওয়া, বিক্রেতার রেটিং আর যাচাইকৃত ব্যাজ.
 * Lists are keyset-paged on indexed (status, <area>, id desc); nothing counts the whole table.
 */

export class AgroError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}
const NEED_SQL = new AgroError('এগ্রো হাবের টেবিল নেই — Supabase SQL Editor-এ supabase/schema-v34-agro-hub.sql চালান', 503);
const missing = (e: { code?: string } | null) => !!e && (e.code === '42P01' || e.code === 'PGRST205');
const NO_CONTACT = 'ফোন নম্বর বা ইমেইল লিখবেন না';
const PAGE = 20;

/* ---------- demo store (no database only) ---------- */

type Rating = { id: number; listing_id: number; seller_id: number; rater_id: number; stars: number; comment: string; created_at: string };
type QRow = Question & { division_id: number | null; district_id: number | null; upazila_id: number | null; union_id: number | null };
const g = globalThis as unknown as {
  __jkAgro?: {
    q: QRow[];
    a: Answer[];
    votes: Set<string>;
    bookings: Booking[];
    alerts: AgroAlert[];
    coop: { listing_id: number; member_id: number; quantity: number; created_at: string }[];
    ratings: Rating[];
    verified: Map<number, string>;
    experts: Map<number, string>;
    seq: number;
  };
};
function demo() {
  if (!g.__jkAgro) {
    const now = Date.now();
    g.__jkAgro = {
      q: [
        { id: 1, member_id: null, topic: 'রোগ', crop: 'ধান', title: 'নমুনা: ধানের পাতায় বাদামি দাগ — কী করব?', body: 'এটি নমুনা প্রশ্ন — ডাটাবেস যুক্ত হলে আসল প্রশ্ন দেখাবে।', image: null, area_label: 'ময়মনসিংহ সদর, ময়মনসিংহ', status: 'approved', answers: 1, expert_answered: true, created_at: new Date(now - 5 * 36e5).toISOString(), division_id: 8, district_id: 1, upazila_id: 1, union_id: null },
        { id: 2, member_id: null, topic: 'গবাদিপশু', crop: 'গরু', title: 'নমুনা: বাছুর খাচ্ছে না, জ্বর আছে', body: 'এটি নমুনা প্রশ্ন।', image: null, area_label: 'ভালুকা, ময়মনসিংহ', status: 'approved', answers: 0, expert_answered: false, created_at: new Date(now - 26 * 36e5).toISOString(), division_id: 8, district_id: 1, upazila_id: 2, union_id: null },
      ],
      a: [{ id: 1, question_id: 1, member_id: null, by_admin: true, expert: true, expert_title: 'নমুনা পরামর্শদাতা', body: 'এটি নমুনা উত্তর — আসল পরামর্শ নয়। প্রয়োগের আগে উপজেলা কৃষি অফিসে নিশ্চিত হোন।', helpful: 2, status: 'approved', created_at: new Date(now - 3 * 36e5).toISOString() }],
      votes: new Set(),
      bookings: [],
      alerts: [{ id: 1, kind: 'পরামর্শ', severity: 'info', title: 'নমুনা সতর্কবার্তা: বোরো বীজতলা তৈরির সময়', body: 'এটি নমুনা — ডাটাবেস যুক্ত হলে এডমিনের দেওয়া আসল সতর্কবার্তা দেখাবে।', division_id: null, district_id: null, upazila_id: null, area_label: 'সারা দেশ', starts_at: new Date(now - 36e5).toISOString(), ends_at: null, pushed: false, created_at: new Date(now - 36e5).toISOString() }],
      coop: [],
      ratings: [],
      verified: new Map(),
      experts: new Map(),
      seq: 100,
    };
  }
  return g.__jkAgro;
}

/* ---------- member names ---------- */

export async function names(ids: (number | null | undefined)[]): Promise<Map<number, string>> {
  const want = [...new Set(ids.filter((x): x is number => typeof x === 'number'))];
  const out = new Map<number, string>();
  if (!want.length) return out;
  const supa = getSupabase();
  if (supa) {
    const { data } = await supa.from('members').select('id,name').in('id', want.slice(0, 200));
    for (const r of (data ?? []) as { id: number; name: string }[]) out.set(r.id, r.name);
  } else {
    for (const m of demoDb().members) if (want.includes(m.id)) out.set(m.id, m.name);
  }
  return out;
}

async function expertTitle(memberId: number): Promise<string | null> {
  const supa = getSupabase();
  if (!supa) return demo().experts.get(memberId) ?? null;
  const { data } = await supa.from('agro_experts').select('title').eq('member_id', memberId).maybeSingle();
  return (data as { title: string } | null)?.title ?? null;
}

/* ============ কৃষি পরামর্শ প্রশ্নোত্তর ============ */

const Q_COLS = 'id,member_id,topic,crop,title,body,image,area_label,status,answers,expert_answered,created_at';

export async function listQuestions(o: {
  division?: number | null;
  union?: number | null;
  member_id?: number | null;
  district?: number | null;
  upazila?: number | null;
  topic?: string | null;
  q?: string | null;
  cursor?: number | null;
  limit?: number;
  status?: 'approved' | 'hidden' | 'all';
}): Promise<{ rows: Question[]; next: string | null }> {
  const limit = Math.min(50, o.limit ?? PAGE);
  const status = o.status ?? 'approved';
  const q = (o.q ?? '').trim().slice(0, 60);
  const supa = getSupabase();
  let rows: Question[];
  if (!supa) {
    rows = demo()
      .q.filter((r) => (status === 'all' || r.status === status) && (!o.member_id || r.member_id === o.member_id) && (!o.union || r.union_id === o.union) && (!o.division || r.division_id === o.division) && (!o.upazila || r.upazila_id === o.upazila) && (!o.district || r.district_id === o.district) && (!o.topic || r.topic === o.topic) && (!q || r.title.includes(q)) && (!o.cursor || r.id < o.cursor))
      .sort((a, b) => b.id - a.id)
      .slice(0, limit + 1);
  } else {
    let qb = supa.from('agro_questions').select(Q_COLS);
    if (status !== 'all') qb = qb.eq('status', status);
    if (o.member_id) qb = qb.eq('member_id', o.member_id);
    // the narrowest area only (each level has its own index)
    if (o.union) qb = qb.eq('union_id', o.union);
    else if (o.upazila) qb = qb.eq('upazila_id', o.upazila);
    else if (o.district) qb = qb.eq('district_id', o.district);
    else if (o.division) qb = qb.eq('division_id', o.division);
    if (o.topic) qb = qb.eq('topic', o.topic);
    if (q) qb = qb.ilike('title', `%${q.replace(/[%_,()]/g, ' ')}%`);
    if (o.cursor) qb = qb.lt('id', o.cursor);
    const { data, error } = await qb.order('id', { ascending: false }).limit(limit + 1);
    if (error) {
      if (missing(error)) throw NEED_SQL;
      throw new AgroError('প্রশ্ন আনা যায়নি', 500);
    }
    rows = (data ?? []) as Question[];
  }
  const page = rows.slice(0, limit);
  const nm = await names(page.map((r) => r.member_id));
  return { rows: page.map((r) => ({ ...r, asker: r.member_id ? nm.get(r.member_id) ?? null : null })), next: rows.length > limit ? String(page[page.length - 1].id) : null };
}

export async function getQuestion(id: number, viewer: number | null, admin = false): Promise<{ question: Question; answers: Answer[] } | null> {
  const supa = getSupabase();
  let question: Question | null;
  let answers: Answer[];
  if (!supa) {
    const d = demo();
    question = d.q.find((r) => r.id === id) ?? null;
    answers = d.a.filter((a) => a.question_id === id);
  } else {
    const [qr, ar] = await Promise.all([
      supa.from('agro_questions').select(Q_COLS).eq('id', id).maybeSingle(),
      supa.from('agro_answers').select('id,question_id,member_id,by_admin,expert,expert_title,body,helpful,status,created_at').eq('question_id', id).order('expert', { ascending: false }).order('helpful', { ascending: false }).order('id').limit(200),
    ]);
    if (qr.error && missing(qr.error)) throw NEED_SQL;
    question = (qr.data as Question) ?? null;
    answers = (ar.data ?? []) as Answer[];
  }
  if (!question || (question.status === 'hidden' && !admin)) return null;
  if (!admin) answers = answers.filter((a) => a.status === 'approved');
  answers.sort((a, b) => Number(b.expert) - Number(a.expert) || b.helpful - a.helpful || a.id - b.id);
  const nm = await names([question.member_id, ...answers.map((a) => a.member_id)]);
  let voted = new Set<number>();
  if (viewer && answers.length) {
    if (!supa) voted = new Set(answers.filter((a) => demo().votes.has(`${a.id}:${viewer}`)).map((a) => a.id));
    else {
      const { data } = await supa.from('agro_answer_votes').select('answer_id').eq('member_id', viewer).in('answer_id', answers.map((a) => a.id));
      voted = new Set(((data ?? []) as { answer_id: number }[]).map((r) => r.answer_id));
    }
  }
  return {
    question: { ...question, asker: question.member_id ? nm.get(question.member_id) ?? null : null },
    answers: answers.map((a) => ({ ...a, author: a.by_admin ? 'জনতার কথা' : a.member_id ? nm.get(a.member_id) ?? null : null, voted: voted.has(a.id) })),
  };
}

export async function askQuestion(b: Record<string, unknown>, memberId: number): Promise<Question> {
  const title = cleanText(b.title, 160);
  const body = cleanText(b.body, 2000);
  const crop = cleanText(b.crop, 40);
  const topic = QA_TOPICS.some((t) => t.key === b.topic) ? String(b.topic) : 'অন্যান্য';
  if (title.length < 5) throw new AgroError('প্রশ্নটা একটু খুলে লিখুন');
  if (hasContact(`${title} ${body} ${crop}`)) throw new AgroError(NO_CONTACT);
  const n = (v: unknown) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);
  const area = await areaFor(n(b.division_id), n(b.district_id), n(b.upazila_id), n(b.union_id));
  if (!area.district_id) throw new AgroError('এলাকা বাছুন (অন্তত জেলা)');
  const img = typeof b.image === 'string' && (b.image.startsWith('https://') || (!getSupabase() && b.image.startsWith('data:image/'))) ? b.image.slice(0, 800_000) : null;
  const row = { member_id: memberId, topic, crop, title, body, image: img, ...area, status: 'approved' as const, answers: 0, expert_answered: false };
  const supa = getSupabase();
  if (!supa) {
    const d = demo();
    const r: QRow = { ...row, id: ++d.seq, created_at: new Date().toISOString() };
    d.q.unshift(r);
    return r;
  }
  const since = new Date(Date.now() - 864e5).toISOString();
  const { count } = await supa.from('agro_questions').select('id', { count: 'exact', head: true }).eq('member_id', memberId).gte('created_at', since);
  if ((count ?? 0) >= 10) throw new AgroError('আজ আর প্রশ্ন করা যাবে না — কাল আবার চেষ্টা করুন', 429);
  const { data, error } = await supa.from('agro_questions').insert(row).select(Q_COLS).single();
  if (error) {
    if (missing(error)) throw NEED_SQL;
    throw new AgroError('প্রশ্ন পাঠানো যায়নি', 500);
  }
  return data as Question;
}

export async function answerQuestion(questionId: number, bodyRaw: unknown, who: { member_id: number | null; admin: boolean }): Promise<Answer> {
  const body = cleanText(bodyRaw, 3000);
  if (body.length < 5) throw new AgroError('উত্তরটা একটু খুলে লিখুন');
  if (!who.admin && hasContact(body)) throw new AgroError(NO_CONTACT);
  const qd = await getQuestion(questionId, null, who.admin);
  if (!qd) throw new AgroError('প্রশ্নটি পাওয়া যায়নি', 404);
  const title = who.member_id ? await expertTitle(who.member_id) : null;
  const row = { question_id: questionId, member_id: who.member_id, by_admin: who.admin, expert: who.admin || !!title, expert_title: who.admin ? 'অফিসিয়াল উত্তর' : title, body, helpful: 0, status: 'approved' as const };
  const supa = getSupabase();
  let saved: Answer;
  if (!supa) {
    const d = demo();
    saved = { ...row, id: ++d.seq, created_at: new Date().toISOString() };
    d.a.push(saved);
    const q = d.q.find((x) => x.id === questionId)!;
    q.answers++;
    if (row.expert) q.expert_answered = true;
  } else {
    const { data, error } = await supa.from('agro_answers').insert(row).select('id,question_id,member_id,by_admin,expert,expert_title,body,helpful,status,created_at').single();
    if (error) throw new AgroError('উত্তর পাঠানো যায়নি', 500);
    saved = data as Answer;
    await supa
      .from('agro_questions')
      .update({ answers: qd.answers.length + 1, ...(row.expert ? { expert_answered: true } : {}) })
      .eq('id', questionId);
  }
  if (qd.question.member_id && qd.question.member_id !== who.member_id)
    await createNotification({ title: '🧑‍🌾 আপনার প্রশ্নের উত্তর এসেছে', body: qd.question.title.slice(0, 100), url: `/agro/qa?q=${questionId}`, kind: 'agro', member_id: qd.question.member_id }).catch(() => null);
  return saved;
}

export async function voteHelpful(answerId: number, memberId: number): Promise<number> {
  const supa = getSupabase();
  if (!supa) {
    const d = demo();
    const a = d.a.find((x) => x.id === answerId);
    if (!a) throw new AgroError('পাওয়া যায়নি', 404);
    const k = `${answerId}:${memberId}`;
    if (!d.votes.has(k)) {
      d.votes.add(k);
      a.helpful++;
    }
    return a.helpful;
  }
  const { error } = await supa.from('agro_answer_votes').insert({ answer_id: answerId, member_id: memberId });
  if (error && error.code !== '23505') throw new AgroError('হয়নি', 500);
  const { count } = await supa.from('agro_answer_votes').select('answer_id', { count: 'exact', head: true }).eq('answer_id', answerId);
  await supa.from('agro_answers').update({ helpful: count ?? 0 }).eq('id', answerId);
  return count ?? 0;
}

export async function moderate(kind: 'question' | 'answer', id: number, action: 'hide' | 'show' | 'delete'): Promise<void> {
  const supa = getSupabase();
  const table = kind === 'question' ? 'agro_questions' : 'agro_answers';
  if (!supa) {
    const d = demo();
    const list = (kind === 'question' ? d.q : d.a) as { id: number; status: string }[];
    if (action === 'delete') {
      if (kind === 'question') d.q = d.q.filter((x) => x.id !== id);
      else d.a = d.a.filter((x) => x.id !== id);
    } else {
      const r = list.find((x) => x.id === id);
      if (r) r.status = action === 'hide' ? 'hidden' : 'approved';
    }
    return;
  }
  const { error } = action === 'delete' ? await supa.from(table).delete().eq('id', id) : await supa.from(table).update({ status: action === 'hide' ? 'hidden' : 'approved' }).eq('id', id);
  if (error) throw new AgroError('হয়নি', 500);
}

export async function recentAnswers(limit = 40): Promise<(Answer & { question_title?: string })[]> {
  const supa = getSupabase();
  if (!supa) return [...demo().a].sort((a, b) => b.id - a.id).slice(0, limit);
  const { data, error } = await supa.from('agro_answers').select('id,question_id,member_id,by_admin,expert,expert_title,body,helpful,status,created_at').order('id', { ascending: false }).limit(limit);
  if (error) {
    if (missing(error)) throw NEED_SQL;
    return [];
  }
  const rows = (data ?? []) as Answer[];
  const nm = await names(rows.map((r) => r.member_id));
  return rows.map((r) => ({ ...r, author: r.member_id ? nm.get(r.member_id) ?? null : null }));
}

/* experts */

export async function listExperts(): Promise<{ member_id: number; title: string; name: string | null }[]> {
  const supa = getSupabase();
  let rows: { member_id: number; title: string }[];
  if (!supa) rows = [...demo().experts].map(([member_id, title]) => ({ member_id, title }));
  else {
    const { data, error } = await supa.from('agro_experts').select('member_id,title').order('created_at', { ascending: false });
    if (error) {
      if (missing(error)) throw NEED_SQL;
      return [];
    }
    rows = (data ?? []) as typeof rows;
  }
  const nm = await names(rows.map((r) => r.member_id));
  return rows.map((r) => ({ ...r, name: nm.get(r.member_id) ?? null }));
}

export async function setExpert(memberId: number, title: string | null): Promise<void> {
  const supa = getSupabase();
  const t = (title ?? '').trim().slice(0, 60);
  if (!supa) {
    const d = demo();
    if (t) d.experts.set(memberId, t);
    else d.experts.delete(memberId);
    return;
  }
  const { error } = t ? await supa.from('agro_experts').upsert({ member_id: memberId, title: t }) : await supa.from('agro_experts').delete().eq('member_id', memberId);
  if (error) throw new AgroError('হয়নি', 500);
}

/* ============ মৌসুমি সতর্কবার্তা ============ */

const AL_COLS = 'id,kind,severity,title,body,division_id,district_id,upazila_id,area_label,starts_at,ends_at,pushed,created_at';

/** Alerts that are on now for an area: country-wide ones plus those for its division/district/upazila. */
export async function activeAlerts(a: { division?: number | null; district?: number | null; upazila?: number | null }, all = false, everywhere = false): Promise<AgroAlert[]> {
  const nowIso = new Date().toISOString();
  const supa = getSupabase();
  let rows: AgroAlert[];
  if (!supa) rows = [...demo().alerts];
  else {
    let qb = supa.from('agro_alerts').select(AL_COLS).order('starts_at', { ascending: false }).limit(all ? 200 : 60);
    if (!all) qb = qb.lte('starts_at', nowIso).or(`ends_at.is.null,ends_at.gt."${nowIso}"`);
    const { data, error } = await qb;
    if (error) {
      if (missing(error)) throw NEED_SQL;
      return [];
    }
    rows = (data ?? []) as AgroAlert[];
  }
  if (all) return rows;
  const now = Date.now();
  // the viewer's narrowest chosen level decides: an alert for a smaller area inside it shows too
  // (district chosen → upazila alerts of that district); nothing chosen → every alert that is on now
  const fits = (r: AgroAlert) => {
    if (a.upazila) return r.upazila_id ? r.upazila_id === a.upazila : r.district_id ? r.district_id === a.district : r.division_id ? r.division_id === a.division : true;
    if (a.district) return r.district_id ? r.district_id === a.district : r.division_id ? r.division_id === a.division : true;
    if (a.division) return r.division_id ? r.division_id === a.division : true;
    return true;
  };
  return rows.filter((r) => +new Date(r.starts_at) <= now && (!r.ends_at || +new Date(r.ends_at) > now) && (everywhere || fits(r)));
}

export async function createAlert(b: Record<string, unknown>): Promise<AgroAlert> {
  const title = cleanText(b.title, 140);
  if (title.length < 3) throw new AgroError('শিরোনাম লিখুন');
  const n = (v: unknown) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);
  const area = await areaFor(n(b.division_id), n(b.district_id), n(b.upazila_id), null);
  const sev = b.severity === 'warning' || b.severity === 'danger' ? b.severity : 'info';
  const ends = typeof b.ends_at === 'string' && b.ends_at ? new Date(`${b.ends_at.slice(0, 10)}T23:59:59+06:00`).toISOString() : null;
  const row = {
    kind: cleanText(b.kind, 30) || 'পরামর্শ',
    severity: sev,
    title,
    body: cleanText(b.body, 1500),
    division_id: area.division_id,
    district_id: area.district_id,
    upazila_id: area.upazila_id,
    area_label: area.area_label || 'সারা দেশ',
    starts_at: new Date().toISOString(),
    ends_at: ends,
    pushed: false,
  };
  let saved: AgroAlert;
  const supa = getSupabase();
  if (!supa) {
    const d = demo();
    saved = { ...row, id: ++d.seq, created_at: new Date().toISOString() } as AgroAlert;
    d.alerts.unshift(saved);
  } else {
    const { data, error } = await supa.from('agro_alerts').insert(row).select(AL_COLS).single();
    if (error) {
      if (missing(error)) throw NEED_SQL;
      throw new AgroError('সংরক্ষণ করা যায়নি', 500);
    }
    saved = data as AgroAlert;
  }
  if (b.push === true) {
    await sendBroadcast({
      title: `🌾 ${saved.kind}: ${saved.title}`.slice(0, 120),
      body: saved.body.slice(0, 180) || saved.area_label,
      url: '/agro',
      kind: 'agro',
      scope: { division_id: saved.division_id, district_id: saved.district_id, upazila_id: saved.upazila_id },
    }).catch(() => null);
    if (supa) await supa.from('agro_alerts').update({ pushed: true }).eq('id', saved.id);
    saved.pushed = true;
  }
  return saved;
}

export async function deleteAlert(id: number): Promise<void> {
  const supa = getSupabase();
  if (!supa) {
    const d = demo();
    d.alerts = d.alerts.filter((a) => a.id !== id);
    return;
  }
  const { error } = await supa.from('agro_alerts').delete().eq('id', id);
  if (error) throw new AgroError('মোছা যায়নি', 500);
}

/* ============ যন্ত্র ভাড়ার বুকিং ============ */

const B_COLS = 'id,listing_id,owner_id,requester_id,date_from,date_to,note,status,created_at';
const isDate = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const todayDhaka = () => new Date(Date.now() + 6 * 36e5).toISOString().slice(0, 10);
const overlaps = (a: { date_from: string; date_to: string }, b: { date_from: string; date_to: string }) => a.date_from <= b.date_to && b.date_from <= a.date_to;

async function bookingsOf(filter: { listing_id?: number; owner_id?: number; requester_id?: number; status?: Booking['status'][] }, limit = 100): Promise<Booking[]> {
  const supa = getSupabase();
  if (!supa)
    return demo()
      .bookings.filter((b) => (!filter.listing_id || b.listing_id === filter.listing_id) && (!filter.owner_id || b.owner_id === filter.owner_id) && (!filter.requester_id || b.requester_id === filter.requester_id) && (!filter.status || filter.status.includes(b.status)))
      .sort((a, b) => b.id - a.id)
      .slice(0, limit);
  let qb = supa.from('agro_bookings').select(B_COLS);
  if (filter.listing_id) qb = qb.eq('listing_id', filter.listing_id);
  if (filter.owner_id) qb = qb.eq('owner_id', filter.owner_id);
  if (filter.requester_id) qb = qb.eq('requester_id', filter.requester_id);
  if (filter.status) qb = qb.in('status', filter.status);
  const { data, error } = await qb.order('id', { ascending: false }).limit(limit);
  if (error) {
    if (missing(error)) throw NEED_SQL;
    return [];
  }
  return (data ?? []) as Booking[];
}

const isMachine = (l: Listing) => l.kind === 'agro' && l.category === 'কৃষি যন্ত্র ভাড়া';

export async function requestBooking(b: Record<string, unknown>, requester: number): Promise<Booking> {
  const l = await getListing(Number(b.listing_id));
  if (!l || l.status !== 'approved' || !isMachine(l)) throw new AgroError('যন্ত্রটি পাওয়া যায়নি', 404);
  if (l.member_id === requester) throw new AgroError('নিজের যন্ত্র নিজে বুক করা যায় না');
  if (!isDate(b.date_from) || !isDate(b.date_to)) throw new AgroError('তারিখ বাছুন');
  const from = String(b.date_from);
  const to = String(b.date_to);
  if (to < from) throw new AgroError('শেষ তারিখ শুরুর আগে হতে পারে না');
  if (from < todayDhaka()) throw new AgroError('আজ বা পরের তারিখ বাছুন');
  if ((Date.parse(to) - Date.parse(from)) / 864e5 > 30) throw new AgroError('একবারে সর্বোচ্চ ৩০ দিনের বুকিং');
  const note = cleanText(b.note, 500);
  if (hasContact(note)) throw new AgroError(NO_CONTACT);
  const taken = await bookingsOf({ listing_id: l.id, status: ['accepted'] });
  if (taken.some((x) => overlaps(x, { date_from: from, date_to: to }))) throw new AgroError('এই তারিখে যন্ত্রটি আগে থেকেই বুক করা — অন্য তারিখ বাছুন');
  const mine = await bookingsOf({ listing_id: l.id, requester_id: requester, status: ['requested'] });
  if (mine.length >= 3) throw new AgroError('এই যন্ত্রে আপনার ৩টা অনুরোধ অপেক্ষায় আছে');
  const row = { listing_id: l.id, owner_id: l.member_id, requester_id: requester, date_from: from, date_to: to, note, status: 'requested' as const };
  let saved: Booking;
  const supa = getSupabase();
  if (!supa) {
    const d = demo();
    saved = { ...row, id: ++d.seq, created_at: new Date().toISOString() };
    d.bookings.unshift(saved);
  } else {
    const { data, error } = await supa.from('agro_bookings').insert(row).select(B_COLS).single();
    if (error) {
      if (missing(error)) throw NEED_SQL;
      throw new AgroError('অনুরোধ পাঠানো যায়নি', 500);
    }
    saved = data as Booking;
  }
  if (l.member_id)
    await createNotification({ title: '🚜 যন্ত্র ভাড়ার নতুন অনুরোধ', body: `${l.title} — ${from} থেকে ${to}`, url: '/agro/bookings', kind: 'agro', member_id: l.member_id }).catch(() => null);
  return saved;
}

export async function myBookings(memberId: number): Promise<{ sent: Booking[]; received: Booking[] }> {
  const [sent, received] = await Promise.all([bookingsOf({ requester_id: memberId }, 60), bookingsOf({ owner_id: memberId }, 100)]);
  const listingIds = [...new Set([...sent, ...received].map((b) => b.listing_id))];
  const titles = new Map<number, string>();
  await Promise.all(listingIds.slice(0, 80).map(async (id) => titles.set(id, (await getListing(id))?.title ?? 'যন্ত্র')));
  const nm = await names([...received.map((b) => b.requester_id), ...sent.map((b) => b.owner_id)]);
  const deco = (b: Booking) => ({ ...b, listing_title: titles.get(b.listing_id), requester_name: nm.get(b.requester_id) ?? null, owner_name: b.owner_id ? nm.get(b.owner_id) ?? null : null });
  return { sent: sent.map(deco), received: received.map(deco) };
}

export async function setBookingStatus(id: number, status: unknown, memberId: number, admin = false): Promise<Booking> {
  let b: Booking | undefined;
  const supa = getSupabase();
  if (supa) {
    const { data } = await supa.from('agro_bookings').select(B_COLS).eq('id', id).maybeSingle();
    b = (data as Booking) ?? undefined;
  } else b = demo().bookings.find((x) => x.id === id);
  if (!b) throw new AgroError('বুকিং পাওয়া যায়নি', 404);
  const owner = admin || b.owner_id === memberId;
  const requester = b.requester_id === memberId;
  const next = String(status) as Booking['status'];
  if ((next === 'accepted' || next === 'declined') && !owner) throw new AgroError('শুধু যন্ত্রের মালিক এটা করতে পারেন', 403);
  if (next === 'cancelled' && !requester && !owner) throw new AgroError('অনুমতি নেই', 403);
  if (!['accepted', 'declined', 'cancelled'].includes(next)) throw new AgroError('ভুল অবস্থা');
  if (next === 'accepted') {
    const taken = await bookingsOf({ listing_id: b.listing_id, status: ['accepted'] });
    if (taken.some((x) => x.id !== b!.id && overlaps(x, b!))) throw new AgroError('এই তারিখে আরেকটা বুকিং আগেই নিশ্চিত করা আছে');
  }
  if (!supa) Object.assign(b, { status: next });
  else {
    const { error } = await supa.from('agro_bookings').update({ status: next, updated_at: new Date().toISOString() }).eq('id', id);
    if (error) throw new AgroError('হয়নি', 500);
  }
  const notify = next === 'cancelled' ? (requester ? b.owner_id : b.requester_id) : b.requester_id;
  const text = { accepted: '✅ যন্ত্র ভাড়ার বুকিং নিশ্চিত হয়েছে', declined: 'যন্ত্র ভাড়ার অনুরোধ গ্রহণ করা হয়নি', cancelled: 'যন্ত্র ভাড়ার বুকিং বাতিল হয়েছে', requested: '' }[next];
  if (notify) await createNotification({ title: text, body: `${b.date_from} থেকে ${b.date_to}`, url: '/agro/bookings', kind: 'agro', member_id: notify }).catch(() => null);
  return { ...b, status: next };
}

/* ============ যৌথ বিক্রি ============ */

async function coopRows(listingId: number) {
  const supa = getSupabase();
  if (!supa) return demo().coop.filter((c) => c.listing_id === listingId);
  const { data } = await supa.from('coop_members').select('listing_id,member_id,quantity,created_at').eq('listing_id', listingId).limit(5000);
  return ((data ?? []) as { listing_id: number; member_id: number; quantity: number; created_at: string }[]).map((r) => ({ ...r, quantity: Number(r.quantity) }));
}

export async function joinCoop(listingId: number, memberId: number, qty: unknown): Promise<void> {
  const l = await getListing(listingId);
  if (!l || l.kind !== 'coop' || l.status !== 'approved') throw new AgroError('গ্রুপটি পাওয়া যায়নি', 404);
  if (l.expires_at && +new Date(l.expires_at) < Date.now()) throw new AgroError('যোগ দেওয়ার সময় শেষ');
  const quantity = Number(qty);
  const supa = getSupabase();
  if (!Number.isFinite(quantity) || quantity < 0 || quantity > 1e7) throw new AgroError('সঠিক পরিমাণ দিন');
  if (quantity === 0) {
    if (!supa) demo().coop = demo().coop.filter((c) => !(c.listing_id === listingId && c.member_id === memberId));
    else await supa.from('coop_members').delete().eq('listing_id', listingId).eq('member_id', memberId);
    return;
  }
  if (!supa) {
    const d = demo();
    const ex = d.coop.find((c) => c.listing_id === listingId && c.member_id === memberId);
    if (ex) ex.quantity = quantity;
    else d.coop.push({ listing_id: listingId, member_id: memberId, quantity, created_at: new Date().toISOString() });
  } else {
    const { error } = await supa.from('coop_members').upsert({ listing_id: listingId, member_id: memberId, quantity });
    if (error) {
      if (missing(error)) throw NEED_SQL;
      throw new AgroError('যোগ দেওয়া যায়নি', 500);
    }
  }
  if (l.member_id && l.member_id !== memberId)
    await createNotification({ title: '🤝 আপনার যৌথ বিক্রির গ্রুপে নতুন সদস্য', body: l.title.slice(0, 100), url: '/agro/coop', kind: 'agro', member_id: l.member_id }).catch(() => null);
}

/* ============ রেটিং ও যাচাইকৃত ব্যাজ ============ */

export async function sellerInfo(memberId: number): Promise<SellerInfo> {
  const supa = getSupabase();
  let recent: Rating[];
  let stats: { avg: number | null; count: number; verified: boolean };
  let dist = [0, 0, 0, 0, 0];
  if (!supa) {
    const all = demo().ratings.filter((r) => r.seller_id === memberId).sort((a, b) => b.id - a.id);
    recent = all.slice(0, 3);
    stats = sellerStatsDemo(memberId);
    for (const r of all) dist[r.stars - 1]++;
  } else {
    // aggregate in SQL (exact at any size) + only the 3 newest rows
    const [st, d, r] = await Promise.all([
      supa.rpc('agro_seller_stats', { ids: [memberId] }),
      supa.rpc('agro_rating_dist', { p_seller: memberId }),
      supa.from('agro_ratings').select('id,listing_id,seller_id,rater_id,stars,comment,created_at').eq('seller_id', memberId).order('id', { ascending: false }).limit(3),
    ]);
    const s0 = ((st.data ?? []) as { avg_stars: number | null; n: number; verified: boolean }[])[0];
    stats = { avg: s0?.avg_stars == null ? null : Math.round(Number(s0.avg_stars) * 10) / 10, count: s0?.n ?? 0, verified: !!s0?.verified };
    if (!s0) {
      const v = await supa.from('agro_verified').select('member_id').eq('member_id', memberId).maybeSingle();
      stats.verified = !!v.data;
    }
    for (const x of (d.data ?? []) as { stars: number; n: number }[]) if (x.stars >= 1 && x.stars <= 5) dist[x.stars - 1] = x.n;
    recent = (r.data ?? []) as Rating[];
  }
  const nm = await names([memberId, ...recent.map((r) => r.rater_id)]);
  return {
    member_id: memberId,
    name: nm.get(memberId) ?? null,
    verified: stats.verified,
    avg: stats.avg,
    count: stats.count,
    recent: recent.map((r) => ({ stars: r.stars, comment: r.comment, created_at: r.created_at, rater: nm.get(r.rater_id) ?? null })),
    dist,
  };
}

/** Dashboard → এগ্রো বিজনেস হাব: my ads (any status), ratings I got (who gave them), my questions, bookings. */
export async function myAgroHub(memberId: number): Promise<MyAgroHub> {
  const supa = getSupabase();
  const COLS = 'id,kind,status,category,title,body,image,link,division_id,district_id,upazila_id,union_id,area_label,extra,member_id,by_admin,featured,expires_at,created_at';
  let ads: Listing[];
  let ratings: Rating[];
  let questions: MyAgroHub['questions'];
  if (!supa) {
    const { listListings } = await import('./listings');
    const pages = await Promise.all((['agro', 'coop'] as const).map((k) => listListings({ kind: k, status: 'all', limit: 60 })));
    ads = pages.flatMap((p) => p.rows).filter((r) => r.member_id === memberId);
    ratings = demo().ratings.filter((r) => r.seller_id === memberId).sort((a, b) => b.id - a.id).slice(0, 50);
    questions = demo().q.filter((q) => q.member_id === memberId).slice(0, 50).map((q) => ({ id: q.id, title: q.title, status: q.status, answers: q.answers, expert_answered: q.expert_answered, created_at: q.created_at }));
  } else {
    // each one an index range scan: listings_member_idx, agro_ratings_seller, agro_q_member
    const [a, r, q] = await Promise.all([
      supa.from('listings').select(COLS).eq('member_id', memberId).in('kind', ['agro', 'coop']).order('created_at', { ascending: false }).limit(60),
      supa.from('agro_ratings').select('id,listing_id,seller_id,rater_id,stars,comment,created_at').eq('seller_id', memberId).order('id', { ascending: false }).limit(50),
      supa.from('agro_questions').select('id,title,status,answers,expert_answered,created_at').eq('member_id', memberId).order('created_at', { ascending: false }).limit(50),
    ]);
    ads = (a.data ?? []) as Listing[];
    ratings = (r.data ?? []) as Rating[];
    questions = (q.data ?? []) as MyAgroHub['questions'];
  }
  const [info, bk, nm] = await Promise.all([
    sellerInfo(memberId),
    myBookings(memberId).catch(() => ({ sent: [] as Booking[], received: [] as Booking[] })),
    names(ratings.map((r) => r.rater_id)),
  ]);
  const titles = new Map(ads.map((l) => [l.id, l.title]));
  const missingIds = [...new Set(ratings.map((r) => r.listing_id))].filter((id) => !titles.has(id)).slice(0, 20);
  await Promise.all(missingIds.map(async (id) => titles.set(id, (await getListing(id))?.title ?? '')));
  return {
    stats: { avg: info.avg, count: info.count, verified: info.verified, dist: info.dist },
    ads,
    ratings: ratings.map((r) => ({ id: r.id, stars: r.stars, comment: r.comment, created_at: r.created_at, rater: nm.get(r.rater_id) ?? null, rater_id: r.rater_id, listing_id: r.listing_id, listing_title: titles.get(r.listing_id) || null })),
    questions,
    bookings: { sent: bk.sent.length, received: bk.received.length, pending: bk.received.filter((b) => b.status === 'requested').length },
  };
}

export async function rateSeller(listingId: number, raterId: number, starsRaw: unknown, commentRaw: unknown): Promise<void> {
  const l = await getListing(listingId);
  if (!l || (l.kind !== 'agro' && l.kind !== 'coop') || !l.member_id) throw new AgroError('এই বিজ্ঞাপনে রেটিং দেওয়া যায় না', 404);
  if (l.member_id === raterId) throw new AgroError('নিজেকে রেটিং দেওয়া যায় না');
  const stars = Math.round(Number(starsRaw));
  if (!(stars >= 1 && stars <= 5)) throw new AgroError('১ থেকে ৫ তারা দিন');
  const comment = cleanText(commentRaw, 300);
  if (hasContact(comment)) throw new AgroError(NO_CONTACT);
  const row = { listing_id: listingId, seller_id: l.member_id, rater_id: raterId, stars, comment };
  const supa = getSupabase();
  if (!supa) {
    const d = demo();
    const ex = d.ratings.find((r) => r.listing_id === listingId && r.rater_id === raterId);
    if (ex) Object.assign(ex, row);
    else d.ratings.push({ ...row, id: ++d.seq, created_at: new Date().toISOString() });
    return;
  }
  const { error } = await supa.from('agro_ratings').upsert(row, { onConflict: 'listing_id,rater_id' });
  if (error) {
    if (missing(error)) throw NEED_SQL;
    throw new AgroError('রেটিং দেওয়া যায়নি', 500);
  }
}

export async function listVerified(): Promise<{ member_id: number; note: string; name: string | null }[]> {
  const supa = getSupabase();
  let rows: { member_id: number; note: string }[];
  if (!supa) rows = [...demo().verified].map(([member_id, note]) => ({ member_id, note }));
  else {
    const { data, error } = await supa.from('agro_verified').select('member_id,note').order('created_at', { ascending: false });
    if (error) {
      if (missing(error)) throw NEED_SQL;
      return [];
    }
    rows = (data ?? []) as typeof rows;
  }
  const nm = await names(rows.map((r) => r.member_id));
  return rows.map((r) => ({ ...r, name: nm.get(r.member_id) ?? null }));
}

export async function setVerified(memberId: number, on: boolean, note = ''): Promise<void> {
  const supa = getSupabase();
  if (!supa) {
    if (on) demo().verified.set(memberId, note);
    else demo().verified.delete(memberId);
    return;
  }
  const { error } = on ? await supa.from('agro_verified').upsert({ member_id: memberId, note: note.slice(0, 200) }) : await supa.from('agro_verified').delete().eq('member_id', memberId);
  if (error) throw new AgroError('হয়নি', 500);
}

export async function deleteRating(id: number): Promise<void> {
  const supa = getSupabase();
  if (!supa) {
    demo().ratings = demo().ratings.filter((r) => r.id !== id);
    return;
  }
  await supa.from('agro_ratings').delete().eq('id', id);
}

export async function recentRatings(limit = 40) {
  const supa = getSupabase();
  let rows: Rating[];
  if (!supa) rows = [...demo().ratings].sort((a, b) => b.id - a.id).slice(0, limit);
  else {
    const { data } = await supa.from('agro_ratings').select('id,listing_id,seller_id,rater_id,stars,comment,created_at').order('id', { ascending: false }).limit(limit);
    rows = (data ?? []) as Rating[];
  }
  const nm = await names([...rows.map((r) => r.seller_id), ...rows.map((r) => r.rater_id)]);
  return rows.map((r) => ({ ...r, seller: nm.get(r.seller_id) ?? null, rater: nm.get(r.rater_id) ?? null }));
}

/* ============ detail-sheet meta ============ */

export async function agroMeta(listingId: number, viewer: number | null): Promise<AgroMeta> {
  const l = await getListing(listingId);
  if (!l || l.status !== 'approved') throw new AgroError('পাওয়া যায়নি', 404);
  const out: AgroMeta = { seller: null, booked: [], coop: null, my_rating: null, my_booking: null, is_owner: !!viewer && viewer === l.member_id };
  const jobs: Promise<unknown>[] = [];
  if (l.member_id && (l.kind === 'agro' || l.kind === 'coop')) jobs.push(sellerInfo(l.member_id).then((s) => (out.seller = s)));
  if (isMachine(l))
    jobs.push(
      bookingsOf({ listing_id: l.id, status: ['accepted', 'requested'] }).then((bs) => {
        const today = todayDhaka();
        out.booked = bs.filter((b) => b.status === 'accepted' && b.date_to >= today).map((b) => ({ from: b.date_from, to: b.date_to }));
        if (viewer) out.my_booking = bs.find((b) => b.requester_id === viewer) ?? null;
      })
    );
  if (l.kind === 'coop')
    jobs.push(
      coopRows(l.id).then((rows) => {
        out.coop = { total: rows.reduce((s, r) => s + r.quantity, 0), members: rows.length, mine: viewer ? rows.find((r) => r.member_id === viewer)?.quantity ?? null : null };
      })
    );
  if (viewer && l.member_id && (l.kind === 'agro' || l.kind === 'coop')) {
    const supa = getSupabase();
    jobs.push(
      (async () => {
        if (!supa) out.my_rating = demo().ratings.find((r) => r.listing_id === l.id && r.rater_id === viewer)?.stars ?? null;
        else {
          const { data } = await supa.from('agro_ratings').select('stars').eq('listing_id', l.id).eq('rater_id', viewer).maybeSingle();
          out.my_rating = (data as { stars: number } | null)?.stars ?? null;
        }
      })()
    );
  }
  await Promise.all(jobs);
  return out;
}


/** demo-store seller stats (no database) */
export function sellerStatsDemo(memberId: number): { avg: number | null; count: number; verified: boolean } {
  const d = demo();
  const rs = d.ratings.filter((r) => r.seller_id === memberId);
  return { avg: rs.length ? Math.round((rs.reduce((s, r) => s + r.stars, 0) / rs.length) * 10) / 10 : null, count: rs.length, verified: d.verified.has(memberId) };
}

/** Admin: find a member by name, username, phone or id — to give a badge or make them an advisor. */
export async function searchMembers(q: string): Promise<{ id: number; name: string; username: string | null; place: string; phone_tail: string | null }[]> {
  const s = q.trim().slice(0, 40);
  if (s.length < 1) return [];
  const supa = getSupabase();
  type Row = { id: number; name: string; username?: string | null; phone?: string | null; current_upazila_id?: number | null; home_upazila_id?: number | null };
  let rows: Row[];
  if (!supa) {
    const l = s.toLowerCase();
    rows = (demoDb().members as unknown as Row[]).filter((m) => String(m.id) === s || m.name.toLowerCase().includes(l) || (m.username ?? '').toLowerCase().includes(l) || (m.phone ?? '').includes(s)).slice(0, 8);
  } else {
    const safe = s.replace(/[%_,()]/g, ' ');
    const digits = s.replace(/\D/g, '');
    const ors = [`name.ilike.%${safe}%`, `username.ilike.%${safe}%`];
    if (digits.length >= 3) ors.push(`phone.ilike.%${digits}%`);
    if (/^\d{1,9}$/.test(s)) ors.push(`id.eq.${s}`);
    const { data } = await supa.from('members').select('id,name,username,phone,current_upazila_id,home_upazila_id').or(ors.join(',')).limit(8);
    rows = (data ?? []) as Row[];
  }
  const { getUpazilas } = await import('./store');
  const upas = await getUpazilas().catch(() => []);
  return rows.map((m) => ({
    id: m.id,
    name: m.name,
    username: m.username ?? null,
    place: upas.find((u) => u.id === (m.current_upazila_id ?? m.home_upazila_id))?.name_bn ?? '',
    phone_tail: m.phone ? `…${String(m.phone).slice(-3)}` : null,
  }));
}


export interface SellerRow {
  member_id: number;
  name: string | null;
  place: string;
  ads: number;
  avg: number | null;
  count: number;
  verified: boolean;
}

/** Admin: sellers (members with approved agro / group-sale ads) with ad count, rating and badge. Keyset-paged by member id; or search by name/phone/id. */
export async function listSellers(o: { q?: string; cursor?: number | null }): Promise<{ rows: SellerRow[]; next: string | null }> {
  const q = (o.q ?? '').trim();
  const supa = getSupabase();
  const { getUpazilas } = await import('./store');
  const upas = await getUpazilas().catch(() => []);
  type Base = { member_id: number; ads: number; avg: number | null; count: number; verified: boolean };
  let base: Base[] = [];
  let next: string | null = null;
  const LIM = 30;
  if (q) {
    const found = await searchMembers(q);
    const ids = found.map((m) => m.id);
    if (!ids.length) return { rows: [], next: null };
    if (!supa) {
      const d = demo();
      const { listListings } = await import('./listings');
      const all = [...(await listListings({ kind: 'agro', status: 'approved', limit: 60 })).rows, ...(await listListings({ kind: 'coop', status: 'approved', limit: 60 })).rows];
      base = ids.map((id) => ({ member_id: id, ads: all.filter((l) => l.member_id === id).length, ...(() => { const s = sellerStatsDemo(id); return { avg: s.avg, count: s.count, verified: s.verified }; })() })).filter((b) => b.ads > 0 || d.verified.has(b.member_id));
    } else {
      const [st, ads] = await Promise.all([
        supa.rpc('agro_seller_stats', { ids }),
        supa.from('listings').select('member_id').in('member_id', ids).in('kind', ['agro', 'coop']).eq('status', 'approved').limit(2000),
      ]);
      const cnt = new Map<number, number>();
      for (const r of (ads.data ?? []) as { member_id: number }[]) cnt.set(r.member_id, (cnt.get(r.member_id) ?? 0) + 1);
      base = ((st.data ?? []) as { seller_id: number; avg_stars: number | null; n: number; verified: boolean }[]).map((r) => ({ member_id: Number(r.seller_id), ads: cnt.get(Number(r.seller_id)) ?? 0, avg: r.avg_stars == null ? null : Number(r.avg_stars), count: r.n, verified: r.verified }));
    }
  } else if (!supa) {
    const { listListings } = await import('./listings');
    const all = [...(await listListings({ kind: 'agro', status: 'approved', limit: 60 })).rows, ...(await listListings({ kind: 'coop', status: 'approved', limit: 60 })).rows];
    const ids = [...new Set(all.map((l) => l.member_id).filter((x): x is number => typeof x === 'number'))].sort((a, b) => a - b).filter((id) => !o.cursor || id > o.cursor);
    base = ids.slice(0, LIM).map((id) => ({ member_id: id, ads: all.filter((l) => l.member_id === id).length, ...(() => { const s = sellerStatsDemo(id); return { avg: s.avg, count: s.count, verified: s.verified }; })() }));
    if (ids.length > LIM) next = String(base[base.length - 1].member_id);
  } else {
    const { data, error } = await supa.rpc('agro_sellers', { after_id: o.cursor ?? 0, lim: LIM });
    if (error) {
      if (missing(error) || error.code === 'PGRST202') throw NEED_SQL;
      throw new AgroError('তালিকা আনা যায়নি', 500);
    }
    base = ((data ?? []) as { member_id: number; ads: number; avg_stars: number | null; n: number; verified: boolean }[]).map((r) => ({ member_id: Number(r.member_id), ads: r.ads, avg: r.avg_stars == null ? null : Number(r.avg_stars), count: r.n, verified: r.verified }));
    if (base.length === LIM) next = String(base[base.length - 1].member_id);
  }
  const nm = await names(base.map((b) => b.member_id));
  const places = new Map<number, string>();
  if (base.length) {
    const ids = base.map((b) => b.member_id);
    const rows: { id: number; current_upazila_id?: number | null; home_upazila_id?: number | null }[] = supa
      ? (((await supa.from('members').select('id,current_upazila_id,home_upazila_id').in('id', ids)).data ?? []) as never)
      : (demoDb().members as never);
    for (const m of rows) if (ids.includes(m.id)) places.set(m.id, upas.find((u) => u.id === (m.current_upazila_id ?? m.home_upazila_id))?.name_bn ?? '');
  }
  return { rows: base.map((b) => ({ ...b, name: nm.get(b.member_id) ?? null, place: places.get(b.member_id) ?? '' })), next };
}


/* ============ admin: questions grouped by the member who asked ============ */

export interface QAUser {
  member_id: number;
  name: string | null;
  count: number;
  last_at: string | null;
}

/** Members who asked questions, newest member first, 20 per page (keyset on member id). */
export async function questionUsers(before: number | null, limit = 20): Promise<{ rows: QAUser[]; next: string | null }> {
  const lim = Math.min(Math.max(limit, 1), 50);
  const supa = getSupabase();
  let base: { member_id: number; n: number; last_at: string | null }[];
  if (!supa) {
    const by = new Map<number, { n: number; last_at: string }>();
    for (const q of demo().q) if (q.member_id && (!before || q.member_id < before)) by.set(q.member_id, { n: (by.get(q.member_id)?.n ?? 0) + 1, last_at: q.created_at });
    base = [...by].map(([member_id, v]) => ({ member_id, ...v })).sort((a, b) => b.member_id - a.member_id).slice(0, lim + 1);
  } else {
    const { data, error } = await supa.rpc('agro_question_users', { p_before: before, p_lim: lim + 1 });
    if (error) {
      if (missing(error)) throw NEED_SQL;
      throw new AgroError('তালিকা আনা যায়নি', 500);
    }
    base = ((data ?? []) as { member_id: number; n: number; last_at: string | null }[]).map((r) => ({ ...r, member_id: Number(r.member_id) }));
  }
  const page = base.slice(0, lim);
  const nm = await names(page.map((r) => r.member_id));
  return {
    rows: page.map((r) => ({ member_id: r.member_id, name: nm.get(r.member_id) ?? null, count: r.n, last_at: r.last_at })),
    next: base.length > lim ? String(page[page.length - 1].member_id) : null,
  };
}

/** A question's answers for the admin: `limit` at a time, oldest first, keyset on answer id ("আরও উত্তর"). */
export async function listAnswers(questionId: number, after: number | null, limit = 3): Promise<{ rows: (Answer & { author: string | null })[]; next: string | null; total: number }> {
  const lim = Math.min(Math.max(limit, 1), 20);
  const supa = getSupabase();
  let rows: Answer[];
  let total = 0;
  if (!supa) {
    const all = demo().a.filter((a) => a.question_id === questionId).sort((a, b) => a.id - b.id);
    total = all.length;
    rows = all.filter((a) => !after || a.id > after).slice(0, lim + 1);
  } else {
    let qb = supa.from('agro_answers').select('id,question_id,member_id,by_admin,expert,expert_title,body,helpful,status,created_at').eq('question_id', questionId);
    if (after) qb = qb.gt('id', after);
    const [r, c] = await Promise.all([qb.order('id', { ascending: true }).limit(lim + 1), supa.from('agro_questions').select('answers').eq('id', questionId).maybeSingle()]);
    rows = (r.data ?? []) as Answer[];
    total = Number((c.data as { answers?: number } | null)?.answers ?? rows.length);
  }
  const page = rows.slice(0, lim);
  const nm = await names(page.map((a) => a.member_id));
  return {
    rows: page.map((a) => ({ ...a, author: a.by_admin ? 'জনতার কথা (এডমিন)' : a.member_id ? nm.get(a.member_id) ?? null : null })),
    next: rows.length > lim ? String(page[page.length - 1].id) : null,
    total,
  };
}
