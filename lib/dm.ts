import { getSupabase } from './supabase';
import { getListing, hasContact } from './listings';
import { createNotification } from './push';

/**
 * Member ↔ member chat (schema-v38: dm_threads + dm_messages).
 * One thread per pair of members (a_id < b_id). Every read is indexed:
 *   my threads     → (a_id|b_id, last_at desc)
 *   a thread's msgs → (thread_id, id desc), keyset by id
 * Phone numbers and email addresses are never allowed in a message.
 */

export class DmError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export interface DmThread {
  id: number;
  peer: { id: number; name: string; avatar_url: string | null };
  listing_id: number | null;
  listing_title: string;
  last_body: string;
  last_mine: boolean;
  last_at: string;
  unread: number;
}
export interface DmMessage {
  id: number;
  thread_id: number;
  mine: boolean;
  body: string;
  listing_id: number | null;
  created_at: string;
}

interface ThreadRow {
  id: number;
  a_id: number;
  b_id: number;
  listing_id: number | null;
  listing_title: string;
  last_body: string;
  last_sender: number | null;
  last_at: string;
  unread_a: number;
  unread_b: number;
}
interface MsgRow {
  id: number;
  thread_id: number;
  sender_id: number;
  body: string;
  listing_id: number | null;
  created_at: string;
}

export const DM_MAX = 2000;
const NEED_SQL = new DmError('চ্যাটের টেবিল নেই — Supabase-এ supabase/schema-v38-member-dm.sql চালান', 503);
const missing = (e: { code?: string } | null) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || e.code === 'PGRST202');

type DemoDm = { threads: ThreadRow[]; msgs: MsgRow[]; seq: number };
const g = globalThis as unknown as { __jkDm?: DemoDm };
const demo = (): DemoDm => (g.__jkDm ??= { threads: [], msgs: [], seq: 0 });

/* ---------- names (one batched lookup per page) ---------- */

async function peers(ids: number[]): Promise<Map<number, { name: string; avatar_url: string | null; status: string }>> {
  const out = new Map<number, { name: string; avatar_url: string | null; status: string }>();
  const uniq = [...new Set(ids)].filter(Boolean);
  if (!uniq.length) return out;
  const sb = getSupabase();
  if (!sb) {
    const { getMemberRowById } = await import('./members-store');
    for (const id of uniq) {
      const r = await getMemberRowById(id).catch(() => null);
      if (r) out.set(id, { name: r.name, avatar_url: (r as { avatar_url?: string | null }).avatar_url ?? null, status: r.status ?? 'active' });
    }
    return out;
  }
  const { data } = await sb.from('members').select('id,name,avatar_url,status').in('id', uniq);
  for (const r of (data ?? []) as { id: number; name: string; avatar_url: string | null; status: string }[]) out.set(Number(r.id), { name: r.name, avatar_url: r.avatar_url, status: r.status });
  return out;
}

function toThread(r: ThreadRow, me: number, names: Map<number, { name: string; avatar_url: string | null }>): DmThread {
  const peerId = r.a_id === me ? r.b_id : r.a_id;
  const p = names.get(peerId);
  return {
    id: r.id,
    peer: { id: peerId, name: p?.name ?? 'সদস্য', avatar_url: p?.avatar_url ?? null },
    listing_id: r.listing_id,
    listing_title: r.listing_title,
    last_body: r.last_body,
    last_mine: r.last_sender === me,
    last_at: r.last_at,
    unread: r.a_id === me ? r.unread_a : r.unread_b,
  };
}
const toMsg = (r: MsgRow, me: number): DmMessage => ({ id: Number(r.id), thread_id: Number(r.thread_id), mine: Number(r.sender_id) === me, body: r.body, listing_id: r.listing_id, created_at: r.created_at });

/* ---------- threads ---------- */

/** My conversations, newest first (keyset on last_at). */
export async function listThreads(me: number, before?: string | null, limit = 30): Promise<{ rows: DmThread[]; next: string | null }> {
  const lim = Math.min(Math.max(limit, 1), 50);
  let rows: ThreadRow[];
  const sb = getSupabase();
  if (!sb) {
    rows = demo()
      .threads.filter((t) => (t.a_id === me || t.b_id === me) && (!before || t.last_at < before))
      .sort((x, y) => (x.last_at < y.last_at ? 1 : -1))
      .slice(0, lim + 1);
  } else {
    // two index range scans (a side, b side) merged here — never an OR over the table
    const side = (col: 'a_id' | 'b_id') => {
      let q = sb.from('dm_threads').select('*').eq(col, me).order('last_at', { ascending: false }).limit(lim + 1);
      if (before) q = q.lt('last_at', before);
      return q;
    };
    const [a, b] = await Promise.all([side('a_id'), side('b_id')]);
    if (missing(a.error) || missing(b.error)) throw NEED_SQL;
    if (a.error || b.error) throw new DmError('বার্তা আনা যায়নি', 500);
    rows = [...((a.data ?? []) as ThreadRow[]), ...((b.data ?? []) as ThreadRow[])].sort((x, y) => (x.last_at < y.last_at ? 1 : -1)).slice(0, lim + 1);
  }
  const more = rows.length > lim;
  rows = rows.slice(0, lim);
  const names = await peers(rows.map((r) => (r.a_id === me ? r.b_id : r.a_id)));
  return { rows: rows.map((r) => toThread(r, me, names)), next: more ? rows[rows.length - 1].last_at : null };
}

/** Total unread across my threads (for the menu badge). */
export async function unreadTotal(me: number): Promise<number> {
  const sb = getSupabase();
  if (!sb) return demo().threads.reduce((s, t) => s + (t.a_id === me ? t.unread_a : t.b_id === me ? t.unread_b : 0), 0);
  const [a, b] = await Promise.all([
    sb.from('dm_threads').select('unread_a').eq('a_id', me).gt('unread_a', 0).limit(200),
    sb.from('dm_threads').select('unread_b').eq('b_id', me).gt('unread_b', 0).limit(200),
  ]);
  if (missing(a.error) || missing(b.error)) return 0;
  return ((a.data ?? []) as { unread_a: number }[]).reduce((s, r) => s + r.unread_a, 0) + ((b.data ?? []) as { unread_b: number }[]).reduce((s, r) => s + r.unread_b, 0);
}

async function threadById(id: number): Promise<ThreadRow | null> {
  const sb = getSupabase();
  if (!sb) return demo().threads.find((t) => t.id === id) ?? null;
  const { data, error } = await sb.from('dm_threads').select('*').eq('id', id).maybeSingle();
  if (missing(error)) throw NEED_SQL;
  return (data as ThreadRow) ?? null;
}

async function mine(id: number, me: number): Promise<ThreadRow> {
  const t = Number.isInteger(id) && id > 0 ? await threadById(id) : null;
  if (!t || (t.a_id !== me && t.b_id !== me)) throw new DmError('কথোপকথন পাওয়া যায়নি', 404);
  return t;
}

/**
 * Open (or reuse) the conversation with another member. From a listing, the
 * listing's poster is the other side — the client never names the member there.
 */
export async function openThread(me: number, input: { member_id?: unknown; listing_id?: unknown }): Promise<DmThread> {
  let peer = Number(input.member_id) || 0;
  let listingId: number | null = null;
  let listingTitle = '';
  if (input.listing_id) {
    const l = await getListing(Number(input.listing_id));
    if (!l || l.status !== 'approved') throw new DmError('বিজ্ঞাপনটি পাওয়া যায়নি', 404);
    if (!l.member_id || l.by_admin) throw new DmError('এই বিজ্ঞাপনটি এডমিনের দেওয়া — লিংক দেখুন');
    peer = l.member_id;
    listingId = l.id;
    listingTitle = l.title.slice(0, 120);
  }
  if (!Number.isInteger(peer) || peer <= 0) throw new DmError('কার সাথে কথা বলবেন বোঝা যায়নি');
  if (peer === me) throw new DmError('এটা আপনার নিজের বিজ্ঞাপন');
  const names = await peers([peer, me]);
  const p = names.get(peer);
  if (!p || p.status === 'banned') throw new DmError('এই সদস্যকে বার্তা পাঠানো যাবে না', 404);

  const [a_id, b_id] = me < peer ? [me, peer] : [peer, me];
  const sb = getSupabase();
  let row: ThreadRow | null;
  if (!sb) {
    const d = demo();
    row = d.threads.find((t) => t.a_id === a_id && t.b_id === b_id) ?? null;
    if (!row) {
      row = { id: ++d.seq, a_id, b_id, listing_id: listingId, listing_title: listingTitle, last_body: '', last_sender: null, last_at: new Date().toISOString(), unread_a: 0, unread_b: 0 };
      d.threads.push(row);
    } else if (listingId) Object.assign(row, { listing_id: listingId, listing_title: listingTitle });
  } else {
    const found = await sb.from('dm_threads').select('*').eq('a_id', a_id).eq('b_id', b_id).maybeSingle();
    if (missing(found.error)) throw NEED_SQL;
    row = (found.data as ThreadRow) ?? null;
    if (!row) {
      // the unique (a_id,b_id) makes a double-click race safe: on conflict we just read it back
      const ins = await sb.from('dm_threads').upsert({ a_id, b_id, listing_id: listingId, listing_title: listingTitle }, { onConflict: 'a_id,b_id', ignoreDuplicates: true }).select('*').maybeSingle();
      if (ins.error && !missing(ins.error)) throw new DmError('কথোপকথন খোলা যায়নি', 500);
      row = (ins.data as ThreadRow) ?? ((await sb.from('dm_threads').select('*').eq('a_id', a_id).eq('b_id', b_id).maybeSingle()).data as ThreadRow);
    } else if (listingId && row.listing_id !== listingId) {
      await sb.from('dm_threads').update({ listing_id: listingId, listing_title: listingTitle }).eq('id', row.id);
      row = { ...row, listing_id: listingId, listing_title: listingTitle };
    }
  }
  if (!row) throw new DmError('কথোপকথন খোলা যায়নি', 500);
  return toThread(row, me, names);
}

/* ---------- messages ---------- */

/**
 * Messages of one thread. `after` = poll for new ones (id > after);
 * `before` = load older (id < before). Newest 50 when neither.
 * Opening a thread marks it read for me.
 */
export async function listMessages(me: number, threadId: number, opt: { after?: number; before?: number } = {}): Promise<{ thread: DmThread; rows: DmMessage[]; older: boolean }> {
  const t = await mine(threadId, me);
  const LIM = 50;
  let rows: MsgRow[];
  const sb = getSupabase();
  if (!sb) {
    let all = demo().msgs.filter((m) => m.thread_id === t.id);
    if (opt.after) all = all.filter((m) => m.id > opt.after!);
    if (opt.before) all = all.filter((m) => m.id < opt.before!);
    rows = opt.after ? all.slice(0, LIM + 1) : all.slice(-(LIM + 1)).reverse();
  } else {
    let q = sb.from('dm_messages').select('id,thread_id,sender_id,body,listing_id,created_at').eq('thread_id', t.id);
    if (opt.after) q = q.gt('id', opt.after).order('id', { ascending: true });
    else {
      if (opt.before) q = q.lt('id', opt.before);
      q = q.order('id', { ascending: false });
    }
    const { data, error } = await q.limit(LIM + 1);
    if (missing(error)) throw NEED_SQL;
    if (error) throw new DmError('বার্তা আনা যায়নি', 500);
    rows = (data ?? []) as MsgRow[];
  }
  const older = !opt.after && rows.length > LIM;
  rows = rows.slice(0, LIM);
  if (!opt.after) rows.reverse(); // oldest → newest for display
  // mark read (only when there is something unread — saves a write per poll)
  const unread = t.a_id === me ? t.unread_a : t.unread_b;
  if (unread > 0) {
    const col = t.a_id === me ? 'unread_a' : 'unread_b';
    if (!sb) (t as unknown as Record<string, number>)[col] = 0;
    else await sb.from('dm_threads').update({ [col]: 0 }).eq('id', t.id);
  }
  const names = await peers([t.a_id === me ? t.b_id : t.a_id]);
  return { thread: toThread({ ...t, unread_a: t.a_id === me ? 0 : t.unread_a, unread_b: t.b_id === me ? 0 : t.unread_b }, me, names), rows: rows.map((r) => toMsg(r, me)), older };
}

export async function sendDm(me: number, threadId: number, raw: unknown): Promise<DmMessage> {
  const body = String(raw ?? '').replace(/\s+\n/g, '\n').trim().slice(0, DM_MAX);
  if (!body) throw new DmError('বার্তা লিখুন');
  if (hasContact(body)) throw new DmError('নিরাপত্তার জন্য বার্তায় ফোন নম্বর বা ইমেইল দেওয়া যাবে না — এখানেই কথা বলুন');
  const t = await mine(threadId, me);
  const peer = t.a_id === me ? t.b_id : t.a_id;
  const peerUnreadBefore = t.a_id === me ? t.unread_b : t.unread_a;
  let msg: MsgRow;
  const sb = getSupabase();
  if (!sb) {
    const d = demo();
    msg = { id: d.msgs.length + 1, thread_id: t.id, sender_id: me, body, listing_id: t.listing_id, created_at: new Date().toISOString() };
    d.msgs.push(msg);
    Object.assign(t, { last_body: body.slice(0, 140), last_sender: me, last_at: msg.created_at });
    if (t.a_id === me) t.unread_b++;
    else t.unread_a++;
  } else {
    const { data, error } = await sb.rpc('dm_send', { p_thread: t.id, p_sender: me, p_body: body, p_listing: t.listing_id });
    if (missing(error)) throw NEED_SQL;
    if (error) throw new DmError('বার্তা পাঠানো যায়নি', 500);
    msg = data as MsgRow;
  }
  // One notification per burst: only when the other side had nothing unread yet.
  if (peerUnreadBefore === 0) {
    const names = await peers([me]);
    await createNotification({
      title: `💬 ${names.get(me)?.name ?? 'একজন সদস্য'} আপনাকে বার্তা পাঠিয়েছেন`,
      body: body.slice(0, 100),
      url: `/dashboard?tab=messages&t=${t.id}`,
      kind: 'dm',
      member_id: peer,
    }).catch(() => null);
  }
  return toMsg(msg, me);
}
