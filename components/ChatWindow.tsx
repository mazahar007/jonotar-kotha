'use client';

import { ListSkeleton } from '@/components/Skeleton';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getStoredToken } from '@/lib/member';
import { IconSend } from './icons';

interface Msg {
  id: number;
  sender: 'admin' | 'member';
  body: string;
  created_at: string;
}

const POLL_MS = 4000;

function timeLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const same = d.toDateString() === today.toDateString();
  return d.toLocaleString('bn-BD', same ? { hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/**
 * Live chat between the admin and one member (polls every few seconds).
 * `as="member"`: the logged-in member's own chat with the admin.
 * `as="admin"`: the admin's chat with `memberId`.
 */
export default function ChatWindow({
  as,
  memberId,
  title,
  disabledReason,
  height = 'h-[60vh] max-h-[560px] min-h-[320px]',
  onSent,
}: {
  as: 'admin' | 'member';
  memberId?: number;
  title?: string;
  /** When set, the input is replaced by this note (e.g. banned). */
  disabledReason?: string;
  height?: string;
  onSent?: () => void;
}) {
  const [msgs, setMsgs] = useState<Msg[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);
  const lastCount = useRef(0);

  const url = as === 'admin' ? `/api/admin/messages?member_id=${memberId}` : '/api/members/me/messages';
  const headers = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (as === 'member') {
      const t = getStoredToken();
      if (t) h['x-member-token'] = t;
    }
    return h;
  }, [as]);

  const load = useCallback(async () => {
    try {
      const res = await fetch(url, { cache: 'no-store', headers: headers() });
      const d = await res.json().catch(() => null);
      if (!res.ok) {
        setError(d?.error || 'বার্তা আনা যায়নি');
        setMsgs((m) => m ?? []);
        return;
      }
      setError('');
      if (Array.isArray(d)) setMsgs(d);
    } catch {
      /* offline — try again on the next tick */
    }
  }, [url, headers]);

  useEffect(() => {
    setMsgs(null);
    lastCount.current = 0;
    load();
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [load]);

  // Scroll to the newest message when new ones arrive.
  useEffect(() => {
    if (!msgs || msgs.length === lastCount.current) return;
    lastCount.current = msgs.length;
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [msgs]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(as === 'admin' ? '/api/admin/messages' : '/api/members/me/messages', {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify(as === 'admin' ? { member_id: memberId, body } : { body }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'পাঠানো যায়নি');
      setText('');
      setMsgs((m) => [...(m ?? []), d as Msg]);
      onSent?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'পাঠানো যায়নি');
    } finally {
      setBusy(false);
    }
  }

  const mine = as;
  return (
    <div className={`flex flex-col overflow-hidden rounded-2xl border border-line bg-surface ${height}`} data-testid="chat-window">
      {title && (
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>
          <p className="truncate text-sm font-bold text-ink">{title}</p>
        </div>
      )}
      <div ref={listRef} className="flex-1 space-y-2 overflow-y-auto bg-overlay/40 p-3 sm:p-4">
        {msgs === null ? (
          <ListSkeleton rows={3} />
        ) : msgs.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-soft">
            {as === 'member' ? 'অ্যাডমিনকে আপনার প্রশ্ন বা সমস্যা লিখুন — উত্তর এখানেই আসবে।' : 'এখনো কোনো বার্তা নেই। প্রথম বার্তাটা পাঠান।'}
          </p>
        ) : (
          msgs.map((m) => {
            const own = m.sender === mine;
            return (
              <div key={m.id} className={`flex ${own ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-sm ${
                    own ? 'rounded-br-md btn-gradient text-white' : 'rounded-bl-md border border-line bg-surface text-ink'
                  }`}
                >
                  {!own && <p className="mb-0.5 text-[11px] font-bold text-brand">{m.sender === 'admin' ? 'অ্যাডমিন' : 'সদস্য'}</p>}
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  <p className={`mt-1 text-right text-[10px] ${own ? 'text-white/70' : 'text-ink-soft'}`}>{timeLabel(m.created_at)}</p>
                </div>
              </div>
            );
          })
        )}
      </div>
      {error && <p className="border-t border-line bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-300">{error}</p>}
      {disabledReason ? (
        <p className="border-t border-line px-4 py-3 text-center text-xs text-ink-soft">{disabledReason}</p>
      ) : (
        <form onSubmit={send} className="flex items-end gap-2 border-t border-line p-2.5">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send(e);
              }
            }}
            rows={1}
            maxLength={2000}
            placeholder="বার্তা লিখুন…"
            aria-label="বার্তা"
            className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-line bg-overlay px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brand"
          />
          <button type="submit" disabled={busy || !text.trim()} aria-label="পাঠান" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl btn-gradient text-white disabled:opacity-50">
            <IconSend className="h-5 w-5" />
          </button>
        </form>
      )}
    </div>
  );
}
