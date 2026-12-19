'use client';

import { ListSkeleton } from '@/components/Skeleton';
import { useCallback, useEffect, useState } from 'react';
import ChatWindow from './ChatWindow';
import { bnNum, timeAgoBn } from '@/lib/time';

interface Thread {
  member_id: number;
  name: string;
  phone: string | null;
  avatar_url: string | null;
  last_body: string;
  last_sender: 'admin' | 'member';
  last_at: string;
  unread: number;
}

/** Admin "বার্তা": every member conversation on the left, the open chat on the right (live). */
export default function AdminInbox() {
  const [threads, setThreads] = useState<Thread[] | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<Thread | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/messages', { cache: 'no-store' });
      const d = await res.json().catch(() => null);
      if (!res.ok) {
        setError(d?.error || 'বার্তা আনা যায়নি');
        setThreads([]);
        return;
      }
      setError('');
      setThreads(Array.isArray(d) ? d : []);
    } catch {
      /* try again */
    }
  }, []);

  useEffect(() => {
    load();
    const id = window.setInterval(() => document.visibilityState === 'visible' && load(), 5000);
    return () => window.clearInterval(id);
  }, [load]);

  return (
    <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div className={`rounded-2xl border border-line bg-surface ${open ? 'hidden lg:block' : ''}`}>
        <p className="border-b border-line px-4 py-3 text-sm font-bold text-ink">কথোপকথন</p>
        {error && <p className="px-4 py-3 text-xs font-semibold text-red-300">{error}</p>}
        {threads === null ? (
          <ListSkeleton rows={4} className="p-4" />
        ) : threads.length === 0 ? (
          <p className="p-6 text-center text-sm text-ink-soft">এখনো কোনো বার্তা নেই। “সদস্য” তালিকা থেকে যে কাউকে বার্তা পাঠাতে পারেন।</p>
        ) : (
          <ul className="max-h-[65vh] overflow-y-auto">
            {threads.map((t) => (
              <li key={t.member_id}>
                <button
                  onClick={() => setOpen(t)}
                  className={`flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left transition last:border-0 hover:bg-overlay ${open?.member_id === t.member_id ? 'bg-brand/10' : ''}`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full btn-gradient font-bold text-white">{t.name.charAt(0)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className={`truncate text-sm ${t.unread ? 'font-bold text-ink' : 'font-semibold text-ink'}`}>{t.name}</span>
                      <span className="shrink-0 text-[10px] text-ink-soft">{timeAgoBn(t.last_at)}</span>
                    </span>
                    <span className={`block truncate text-xs ${t.unread ? 'font-semibold text-ink' : 'text-ink-soft'}`}>
                      {t.last_sender === 'admin' ? 'আপনি: ' : ''}
                      {t.last_body}
                    </span>
                  </span>
                  {t.unread > 0 && <span className="shrink-0 rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold text-white">{bnNum(t.unread)}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={open ? '' : 'hidden lg:block'}>
        {open ? (
          <div className="space-y-2">
            <button onClick={() => setOpen(null)} className="text-sm font-semibold text-brand lg:hidden">
              ← সব কথোপকথন
            </button>
            <ChatWindow as="admin" memberId={open.member_id} title={open.name} onSent={load} />
          </div>
        ) : (
          <div className="flex h-full min-h-[320px] items-center justify-center rounded-2xl border border-dashed border-line text-sm text-ink-soft">
            বাঁ দিক থেকে একটা কথোপকথন বেছে নিন
          </div>
        )}
      </div>
    </div>
  );
}
