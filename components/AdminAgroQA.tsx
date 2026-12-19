'use client';

import { useCallback, useState } from 'react';
import { MemberPicker } from './AdminAgroExtras';
import { bnNum, timeAgoBn } from '@/lib/time';
import type { Answer, Question } from '@/lib/agro-types';
import type { QAUser } from '@/lib/agro';

const inputCls = 'min-h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand';
const post = (body: unknown) => fetch('/api/admin/agro', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const get = (qs: string) => fetch(`/api/admin/agro?${qs}&fresh=${Date.now()}`).then((r) => r.json());
type Ans = Answer & { author: string | null };

/** Admin Q&A, grouped by the member who asked: pick a member → their questions → answers (3 at a time, "আরও উত্তর"). */
export default function AdminAgroQA() {
  const [users, setUsers] = useState<QAUser[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [picked, setPicked] = useState<{ id: number; name: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const loadUsers = useCallback(async (cursor?: string | null) => {
    setBusy(true);
    const d = await get(`what=qa_users${cursor ? `&cursor=${cursor}` : ''}`).catch(() => null);
    setBusy(false);
    setUsers((cur) => (cursor ? [...(cur ?? []), ...(d?.rows ?? [])] : d?.rows ?? []));
    setNext(d?.next ?? null);
  }, []);
  // first load when the folder is shown
  const [started, setStarted] = useState(false);
  if (!started) {
    setStarted(true);
    loadUsers();
  }

  return (
    <div className="space-y-3" data-testid="admin-qa-users">
      <div>
        <h4 className="font-bold text-ink">প্রশ্ন — ইউজার অনুযায়ী</h4>
        <p className="text-xs text-ink-soft">ইউজারের নামে চাপলে তার সব প্রশ্ন দেখাবে। প্রশ্নের নিচে অন্যদের উত্তর দেখুন, চাইলে এডমিন হিসেবে উত্তর দিন।</p>
      </div>
      <MemberPicker onPick={(m) => (setPicked({ id: m.id, name: m.name }), setOpen(m.id))} placeholder="নাম লিখে ইউজার খুঁজুন" testId="qa-user-search" />
      {picked && !users?.some((u) => u.member_id === picked.id) && (
        <div className="rounded-2xl border border-line">
          <UserRow u={{ member_id: picked.id, name: picked.name, count: 0, last_at: null }} open={open === picked.id} onToggle={() => setOpen(open === picked.id ? null : picked.id)} />
        </div>
      )}
      <ul className="divide-y divide-line rounded-2xl border border-line">
        {users === null && <li className="p-4 text-center text-sm text-ink-soft">লোড হচ্ছে…</li>}
        {users?.map((u) => (
          <li key={u.member_id}>
            <UserRow u={u} open={open === u.member_id} onToggle={() => setOpen(open === u.member_id ? null : u.member_id)} />
          </li>
        ))}
        {users && !users.length && <li className="p-4 text-center text-sm text-ink-soft">এখনো কেউ প্রশ্ন করেননি</li>}
      </ul>
      {next && (
        <div className="text-center">
          <button onClick={() => loadUsers(next)} disabled={busy} className="min-h-10 rounded-xl border border-line-strong px-5 text-sm font-bold text-ink hover:bg-overlay disabled:opacity-50" data-testid="qa-users-more">
            {busy ? 'আনা হচ্ছে…' : 'আরও ইউজার দেখুন'}
          </button>
        </div>
      )}
    </div>
  );
}

function UserRow({ u, open, onToggle }: { u: QAUser; open: boolean; onToggle: () => void }) {
  return (
    <div>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 p-3 text-left hover:bg-overlay/60" data-testid="qa-user">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full btn-gradient font-bold text-white">{(u.name ?? '?').charAt(0)}</span>
        <span className="min-w-0 flex-1">
          <b className="block truncate text-ink">{u.name ?? `সদস্য #${u.member_id}`}</b>
          <span className="text-xs text-ink-soft">
            {u.count ? `${bnNum(u.count)}টি প্রশ্ন` : 'প্রশ্ন দেখুন'}
            {u.last_at ? ` · সর্বশেষ ${timeAgoBn(u.last_at)}` : ''}
          </span>
        </span>
        <span className="text-ink-soft">{open ? '▴' : '▾'}</span>
      </button>
      {open && <UserQuestions memberId={u.member_id} />}
    </div>
  );
}

function UserQuestions({ memberId }: { memberId: number }) {
  const [qs, setQs] = useState<Question[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const load = useCallback(
    async (cursor?: string | null) => {
      const d = await get(`what=qa_user_questions&member_id=${memberId}${cursor ? `&cursor=${cursor}` : ''}`).catch(() => null);
      setQs((cur) => (cursor ? [...(cur ?? []), ...(d?.rows ?? [])] : d?.rows ?? []));
      setNext(d?.next ?? null);
    },
    [memberId]
  );
  if (!started) {
    setStarted(true);
    load();
  }
  return (
    <div className="space-y-2 bg-overlay/40 p-3">
      {qs === null && <p className="text-center text-sm text-ink-soft">লোড হচ্ছে…</p>}
      {qs?.map((q) => (
        <QuestionItem key={q.id} q={q} onChanged={() => load()} />
      ))}
      {qs && !qs.length && <p className="text-center text-sm text-ink-soft">কোনো প্রশ্ন নেই</p>}
      {next && (
        <button onClick={() => load(next)} className="w-full rounded-xl border border-line-strong py-2 text-sm font-bold text-ink hover:bg-overlay">
          আরও প্রশ্ন
        </button>
      )}
    </div>
  );
}

function QuestionItem({ q, onChanged }: { q: Question; onChanged: () => void }) {
  const [answers, setAnswers] = useState<Ans[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [total, setTotal] = useState(q.answers);
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [okMsg, setOkMsg] = useState('');

  async function loadAnswers(cursor?: string | null) {
    setBusy(true);
    const d = await get(`what=qa_answers&question_id=${q.id}${cursor ? `&cursor=${cursor}` : ''}&limit=3`).catch(() => null);
    setBusy(false);
    setAnswers((cur) => (cursor ? [...(cur ?? []), ...(d?.rows ?? [])] : d?.rows ?? []));
    setNext(d?.next ?? null);
    if (d?.total != null) setTotal(d.total);
  }
  const mod = async (kind: 'question' | 'answer', id: number, op: 'hide' | 'show' | 'delete') => {
    if (op === 'delete' && !confirm('স্থায়ীভাবে মুছবেন?')) return;
    await post({ action: 'moderate', kind, id, op });
    if (kind === 'question') onChanged();
    else loadAnswers();
  };

  return (
    <div className={`rounded-2xl border border-line bg-surface p-3 ${q.status === 'hidden' ? 'opacity-60' : ''}`} data-testid="qa-user-question">
      <a href={`/agro/qa?q=${q.id}`} target="_blank" rel="noreferrer" className="block">
        <b className="text-ink">{q.title}</b>
        <span className="block text-xs text-ink-soft">
          {q.topic} · {q.area_label} · {timeAgoBn(q.created_at)}
          {q.status === 'hidden' && ' · লুকানো'}
        </span>
      </a>
      {q.body && <p className="mt-1 line-clamp-2 text-sm text-ink-soft">{q.body}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-bold">
        <button onClick={() => (answers ? (setAnswers(null), setNext(null)) : loadAnswers())} className="text-sky-600" data-testid="qa-show-answers">
          {answers ? 'উত্তর লুকান' : `অন্যদের উত্তর দেখুন (${bnNum(total)})`}
        </button>
        <button onClick={() => setReply(reply === null ? '' : null)} className="text-emerald-600" data-testid="admin-qa-reply">
          এডমিন উত্তর দিন
        </button>
        <button onClick={() => mod('question', q.id, q.status === 'hidden' ? 'show' : 'hide')} className="text-amber-600">
          {q.status === 'hidden' ? 'দেখান' : 'লুকান'}
        </button>
        <button onClick={() => mod('question', q.id, 'delete')} className="text-red-500">
          মুছুন
        </button>
      </div>
      {reply !== null && (
        <div className="mt-2 space-y-2">
          <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={3} placeholder="অফিসিয়াল উত্তর — “জনতার কথা · অফিসিয়াল উত্তর” নামে দেখাবে" className={`${inputCls} py-2`} data-testid="admin-qa-reply-text" />
          <button
            disabled={reply.trim().length < 5}
            onClick={async () => {
              const r = await post({ action: 'answer', question_id: q.id, body: reply });
              if (!r.ok) return setMsg((await r.json().catch(() => ({}))).error || 'হয়নি');
              setMsg('');
              setReply(null);
              setOkMsg('✅ উত্তর প্রকাশ হয়েছে — সবার শেষে যোগ হয়েছে (“আরও উত্তর” চাপলে দেখবেন)');
              loadAnswers();
            }}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
            data-testid="admin-qa-reply-send"
          >
            উত্তর প্রকাশ করুন
          </button>
        </div>
      )}
      {msg && <p className="mt-1 text-sm text-red-500">{msg}</p>}
      {okMsg && <p className="mt-1 text-sm font-semibold text-emerald-600">{okMsg}</p>}
      {answers && (
        <ul className="mt-2 space-y-1.5" data-testid="qa-answer-list">
          {answers.map((a) => (
            <li key={a.id} className={`rounded-xl bg-overlay px-3 py-2 text-sm ${a.status === 'hidden' ? 'opacity-50' : ''}`}>
              <span className="block text-xs font-bold text-ink-soft">
                {a.author ?? 'সদস্য'}
                {a.expert ? ' · ✓ পরামর্শদাতা' : ''} · {timeAgoBn(a.created_at)}
              </span>
              <span className="text-ink">{a.body}</span>
              <span className="mt-1 flex gap-3 text-xs font-bold">
                <button onClick={() => mod('answer', a.id, a.status === 'hidden' ? 'show' : 'hide')} className="text-amber-600">
                  {a.status === 'hidden' ? 'দেখান' : 'লুকান'}
                </button>
                <button onClick={() => mod('answer', a.id, 'delete')} className="text-red-500">
                  মুছুন
                </button>
              </span>
            </li>
          ))}
          {!answers.length && <li className="text-center text-xs text-ink-soft">কোনো উত্তর নেই</li>}
          {next && (
            <li>
              <button onClick={() => loadAnswers(next)} disabled={busy} className="w-full rounded-xl border border-line-strong py-2 text-sm font-bold text-ink hover:bg-overlay disabled:opacity-50" data-testid="qa-answers-more">
                {busy ? 'আনা হচ্ছে…' : 'আরও উত্তর দেখুন (Load more)'}
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
