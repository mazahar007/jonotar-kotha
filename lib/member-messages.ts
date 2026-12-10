import { getSupabase } from './supabase';

/**
 * Phase 34 — admin ↔ member chat (table member_messages, schema-v23).
 * In-memory demo store when there is no database.
 */

export interface ChatMessage {
  id: number;
  member_id: number;
  sender: 'admin' | 'member';
  body: string;
  read_by_admin: boolean;
  read_by_member: boolean;
  created_at: string;
}

export interface ChatThread {
  member_id: number;
  last_body: string;
  last_sender: 'admin' | 'member';
  last_at: string;
  unread: number;
}

export class ChatError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}
const NEED_SQL = new ChatError('বার্তার টেবিল নেই — Supabase SQL Editor-এ supabase/schema-v23-member-status-chat.sql চালান', 503);
const missing = (e: { code?: string } | null) => !!e && (e.code === '42P01' || e.code === 'PGRST205');

const g = globalThis as unknown as { __jkChat?: ChatMessage[] };
const demo = () => (g.__jkChat ??= []);

export const MAX_BODY = 2000;

export async function listThread(memberId: number, limit = 200): Promise<ChatMessage[]> {
  const sb = getSupabase();
  if (!sb) return demo().filter((m) => m.member_id === memberId).slice(-limit);
  const { data, error } = await sb
    .from('member_messages')
    .select('*')
    .eq('member_id', memberId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (missing(error)) throw NEED_SQL;
  if (error) throw new ChatError('বার্তা আনা যায়নি', 500);
  return ((data ?? []) as ChatMessage[]).reverse();
}

export async function sendMessage(memberId: number, sender: 'admin' | 'member', bodyRaw: string): Promise<ChatMessage> {
  const body = bodyRaw.trim().slice(0, MAX_BODY);
  if (!body) throw new ChatError('বার্তা লিখুন');
  const row = {
    member_id: memberId,
    sender,
    body,
    read_by_admin: sender === 'admin',
    read_by_member: sender === 'member',
  };
  const sb = getSupabase();
  if (!sb) {
    const m: ChatMessage = { ...row, id: (demo().at(-1)?.id ?? 0) + 1, created_at: new Date().toISOString() };
    demo().push(m);
    return m;
  }
  const { data, error } = await sb.from('member_messages').insert(row).select().single();
  if (missing(error)) throw NEED_SQL;
  if (error || !data) throw new ChatError('পাঠানো যায়নি', 500);
  return data as ChatMessage;
}

/** Mark the other side's messages in a thread as read. */
export async function markRead(memberId: number, reader: 'admin' | 'member'): Promise<void> {
  const col = reader === 'admin' ? 'read_by_admin' : 'read_by_member';
  const other = reader === 'admin' ? 'member' : 'admin';
  const sb = getSupabase();
  if (!sb) {
    for (const m of demo()) if (m.member_id === memberId && m.sender === other) m[col] = true;
    return;
  }
  await sb.from('member_messages').update({ [col]: true }).eq('member_id', memberId).eq('sender', other).eq(col, false);
}

/** Unread admin → member messages for one member. */
export async function memberUnread(memberId: number): Promise<number> {
  const sb = getSupabase();
  if (!sb) return demo().filter((m) => m.member_id === memberId && m.sender === 'admin' && !m.read_by_member).length;
  const { count, error } = await sb
    .from('member_messages')
    .select('id', { count: 'exact', head: true })
    .eq('member_id', memberId)
    .eq('sender', 'admin')
    .eq('read_by_member', false);
  return error ? 0 : (count ?? 0);
}

/** Every conversation, newest first, with the admin's unread count. */
export async function listThreads(): Promise<ChatThread[]> {
  let rows: ChatMessage[];
  const sb = getSupabase();
  if (!sb) rows = [...demo()];
  else {
    const { data, error } = await sb.from('member_messages').select('*').order('created_at', { ascending: false }).limit(2000);
    if (missing(error)) throw NEED_SQL;
    if (error) throw new ChatError('বার্তা আনা যায়নি', 500);
    rows = (data ?? []) as ChatMessage[];
  }
  const map = new Map<number, ChatThread>();
  for (const m of rows.sort((a, b) => b.created_at.localeCompare(a.created_at))) {
    let t = map.get(m.member_id);
    if (!t) {
      t = { member_id: m.member_id, last_body: m.body, last_sender: m.sender, last_at: m.created_at, unread: 0 };
      map.set(m.member_id, t);
    }
    if (m.sender === 'member' && !m.read_by_admin) t.unread++;
  }
  return [...map.values()];
}
