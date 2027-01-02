'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getStoredToken } from '@/lib/member';
import { bnNum, timeAgoBn } from '@/lib/time';
import type { DmMessage, DmThread } from '@/lib/dm';

const hdr = (json = false): Record<string, string> => {
  const t = getStoredToken();
  return { ...(json ? { 'Content-Type': 'application/json' } : {}), ...(t ? { 'x-member-token': t } : {}) };
};
const visible = () => typeof document === 'undefined' || document.visibilityState === 'visible';

function Face({ p, size = 'h-11 w-11 text-base' }: { p: DmThread['peer']; size?: string }) {
  return p.avatar_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={p.avatar_url} alt="" className={`${size} shrink-0 rounded-full object-cover`} />
  ) : (
    <span className={`${size} flex shrink-0 items-center justify-center rounded-full btn-gradient font-bold text-white`}>{p.name.charAt(0)}</span>
  );
}

/**
 * Dashboard → বার্তা: every member this member talks with, each in its own
 * conversation box. Live by polling only what is new (id > last), and only
 * while the tab is visible.
 */
export default function MemberInbox({ initialThread, startListing, onUnread }: { initialThread?: number | null; startListing?: number | null; onUnread?: (n: number) => void }) {
  const [threads, setThreads] = useState<DmThread[] | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<number | null>(initialThread ?? null);

  const loadThreads = useCallback(async () => {
    const res = await fetch('/api/dm', { cache: 'no-store', headers: hdr() }).catch(() => null);
    const d = await res?.json().catch(() => null);
    if (!res?.ok) return setError(d?.error || 'বার্তা আনা যায়নি');
    setError('');
    setThreads(d.rows as DmThread[]);
    onUnread?.(Number(d.unread) || 0);
  }, [onUnread]);

  useEffect(() => {
    loadThreads();
    const id = window.setInterval(() => visible() && loadThreads(), 15000);
    return () => window.clearInterval(id);
  }, [loadThreads]);

  const pick = (id: number | null) => {
    setOpen(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('t', String(id));
    else url.searchParams.delete('t');
    window.history.replaceState(null, '', url);
  };

  // Came here from an ad's "যোগাযোগ" after login (?listing=ID): open that seller's chat once.
  const [startError, setStartError] = useState('');
  const started = useRef(false);
  useEffect(() => {
    if (!startListing || started.current) return;
    started.current = true;
    (async () => {
      const res = await fetch('/api/dm', { method: 'POST', headers: hdr(true), body: JSON.stringify({ listing_id: startListing }) }).catch(() => null);
      const d = await res?.json().catch(() => ({}));
      const url = new URL(window.location.href);
      url.searchParams.delete('listing');
      window.history.replaceState(null, '', url);
      if (!res?.ok || !d?.id) return setStartError(d?.error || 'চ্যাট খোলা যায়নি');
      await loadThreads();
      pick(Number(d.id));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startListing]);

  const current = threads?.find((t) => t.id === open) ?? null;

  return (
    <div className="grid min-h-[28rem] gap-3 md:grid-cols-[17rem_minmax(0,1fr)]" data-testid="dm-inbox">
      {/* conversation list — hidden on phones while a chat is open */}
      <div className={`min-w-0 ${open ? 'hidden md:block' : ''}`}>
        <p className="mb-2 text-[13px] font-bold text-ink-soft">কথোপকথন {threads ? `(${bnNum(threads.length)})` : ''}</p>
        {startError && <p className="mb-2 rounded-xl bg-red-500/10 px-3 py-2 text-sm font-semibold text-[color:var(--chip-red-tx)]" data-testid="dm-start-error">{startError}</p>}
        {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm font-semibold text-[color:var(--chip-red-tx)]">{error}</p>}
        {!threads && !error && (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-2xl bg-overlay" />
            ))}
          </div>
        )}
        {threads?.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line p-5 text-center text-sm text-ink-soft">
            এখনো কারো সাথে কথা হয়নি।
            <br />
            এগ্রো হাব, চাকরি বা অন্য বিজ্ঞাপনে <b className="text-ink">💬 বার্তা পাঠান</b> চাপলে কথোপকথন এখানে আসবে।
            <Link href="/agro" className="mt-3 block font-bold text-brand underline">
              এগ্রো হাবে যান
            </Link>
          </div>
        )}
        <ul className="space-y-1.5">
          {threads?.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => pick(t.id)}
                className={`flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition ${open === t.id ? 'border-brand bg-brand/10' : 'border-line bg-surface hover:bg-overlay'}`}
                data-testid="dm-thread"
              >
                <Face p={t.peer} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <b className={`truncate text-sm ${t.unread ? 'text-ink' : 'text-ink'}`}>{t.peer.name}</b>
                    <span className="shrink-0 text-xs text-ink-soft">{t.last_body ? timeAgoBn(t.last_at) : ''}</span>
                  </span>
                  {t.listing_title && <span className="block truncate text-xs font-semibold text-brand">📌 {t.listing_title}</span>}
                  <span className="flex items-center gap-2">
                    <span className={`truncate text-[13px] ${t.unread ? 'font-bold text-ink' : 'text-ink-soft'}`}>
                      {t.last_body ? `${t.last_mine ? 'আপনি: ' : ''}${t.last_body}` : 'নতুন কথোপকথন'}
                    </span>
                    {t.unread > 0 && <span className="ml-auto shrink-0 rounded-full bg-brand px-1.5 text-xs font-bold text-white">{bnNum(t.unread)}</span>}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className={`min-w-0 ${open ? '' : 'hidden md:block'}`}>
        {open ? (
          <Conversation key={open} id={open} fallback={current} onBack={() => pick(null)} onChange={loadThreads} />
        ) : (
          <div className="flex h-full min-h-[20rem] items-center justify-center rounded-2xl border border-dashed border-line p-6 text-center text-sm text-ink-soft">বাম পাশ থেকে একটি কথোপকথন বেছে নিন</div>
        )}
      </div>
    </div>
  );
}

function Conversation({ id, fallback, onBack, onChange }: { id: number; fallback: DmThread | null; onBack: () => void; onChange: () => void }) {
  const [thread, setThread] = useState<DmThread | null>(fallback);
  const [msgs, setMsgs] = useState<DmMessage[] | null>(null);
  const [older, setOlder] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const box = useRef<HTMLDivElement | null>(null);
  const lastId = useRef(0);
  const stick = useRef(true);

  const toBottom = () => requestAnimationFrame(() => box.current && (box.current.scrollTop = box.current.scrollHeight));

  // first page
  useEffect(() => {
    let live = true;
    fetch(`/api/dm/${id}`, { cache: 'no-store', headers: hdr() })
      .then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => ({})) }))
      .then(({ ok, d }) => {
        if (!live) return;
        if (!ok) return setError(d?.error || 'কথোপকথন খোলা যায়নি');
        setThread(d.thread);
        setMsgs(d.rows);
        setOlder(!!d.older);
        lastId.current = d.rows.length ? d.rows[d.rows.length - 1].id : 0;
        toBottom();
        onChange(); // unread cleared → refresh the list/badge
      })
      .catch(() => live && setError('কথোপকথন খোলা যায়নি'));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // live: ask only for what is newer than the last message we have
  useEffect(() => {
    const tick = async () => {
      if (!visible() || msgs === null) return;
      const r = await fetch(`/api/dm/${id}?after=${lastId.current}`, { cache: 'no-store', headers: hdr() }).catch(() => null);
      if (!r?.ok) return;
      const d = await r.json().catch(() => null);
      const fresh = (d?.rows ?? []) as DmMessage[];
      if (!fresh.length) return;
      setMsgs((m) => {
        const have = new Set((m ?? []).map((x) => x.id));
        return [...(m ?? []), ...fresh.filter((x) => !have.has(x.id))];
      });
      lastId.current = fresh[fresh.length - 1].id;
      if (stick.current) toBottom();
      onChange();
    };
    const t = window.setInterval(tick, 4000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, msgs === null]);

  async function loadOlder() {
    if (!msgs?.length) return;
    const r = await fetch(`/api/dm/${id}?before=${msgs[0].id}`, { cache: 'no-store', headers: hdr() }).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (!r?.ok || !d) return;
    setMsgs((m) => [...(d.rows as DmMessage[]), ...(m ?? [])]);
    setOlder(!!d.older);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError('');
    const r = await fetch(`/api/dm/${id}`, { method: 'POST', headers: hdr(true), body: JSON.stringify({ body }) }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    setSending(false);
    if (!r?.ok) return setError(d?.error || 'পাঠানো যায়নি');
    setText('');
    setMsgs((m) => (m?.some((x) => x.id === d.id) ? m : [...(m ?? []), d as DmMessage]));
    lastId.current = Math.max(lastId.current, Number(d.id));
    stick.current = true;
    toBottom();
    onChange();
  }

  const peer = thread?.peer;
  return (
    <div className="jk-card flex h-[min(70dvh,36rem)] flex-col overflow-hidden" data-testid="dm-conversation">
      <div className="flex items-center gap-3 border-b border-line px-3 py-2.5">
        <button type="button" onClick={onBack} className="flex h-9 w-9 items-center justify-center rounded-full text-lg text-ink hover:bg-overlay md:hidden" aria-label="সব কথোপকথন">
          ←
        </button>
        {peer && <Face p={peer} size="h-9 w-9 text-sm" />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-ink">{peer?.name ?? '…'}</p>
          {thread?.listing_title && <p className="truncate text-xs font-semibold text-brand">📌 {thread.listing_title}</p>}
        </div>
      </div>
      <div
        ref={box}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="flex-1 space-y-2 overflow-y-auto bg-overlay/40 px-3 py-3"
      >
        {older && (
          <button type="button" onClick={loadOlder} className="mx-auto block rounded-full bg-overlay px-3 py-1 text-[13px] font-semibold text-ink-soft">
            আগের বার্তা দেখুন
          </button>
        )}
        {msgs === null && !error && <p className="py-10 text-center text-sm text-ink-soft">লোড হচ্ছে…</p>}
        {msgs?.length === 0 && <p className="py-10 text-center text-sm text-ink-soft">প্রথম বার্তাটি লিখুন — শুভেচ্ছা দিয়ে শুরু করুন 🙂</p>}
        {msgs?.map((m) => (
          <div key={m.id} className={`flex ${m.mine ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${m.mine ? 'rounded-br-md bg-brand text-white' : 'rounded-bl-md bg-surface text-ink shadow-sm'}`} data-testid={m.mine ? 'dm-mine' : 'dm-theirs'}>
              <p className="whitespace-pre-line break-words">{m.body}</p>
              <p className={`mt-0.5 text-right text-xs ${m.mine ? 'text-white/70' : 'text-ink-soft'}`}>{timeAgoBn(m.created_at)}</p>
            </div>
          </div>
        ))}
      </div>
      {error && <p className="bg-red-500/10 px-3 py-2 text-[13px] font-semibold text-[color:var(--chip-red-tx)]">{error}</p>}
      <form onSubmit={send} className="flex items-end gap-2 border-t border-line p-2.5">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              (e.currentTarget.form as HTMLFormElement | null)?.requestSubmit();
            }
          }}
          rows={1}
          maxLength={2000}
          placeholder="বার্তা লিখুন…"
          className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-line bg-overlay px-3 py-2.5 text-sm text-ink outline-none focus:border-brand"
          data-testid="dm-input"
        />
        <button type="submit" disabled={sending || !text.trim()} className="min-h-11 shrink-0 rounded-xl btn-gradient px-4 text-sm font-bold text-white disabled:opacity-50" data-testid="dm-send">
          পাঠান
        </button>
      </form>
      <p className="px-3 pb-2 text-xs text-ink-soft">🔒 নিরাপত্তার জন্য ফোন নম্বর বা ইমেইল পাঠানো যায় না। অগ্রিম টাকা চাইলে সতর্ক থাকুন।</p>
    </div>
  );
}
