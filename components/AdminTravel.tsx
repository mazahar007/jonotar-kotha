'use client';

import { useEffect, useState } from 'react';
import AdminListings from './AdminListings';

type Sub = 'travel' | 'tour';
const SUBS: { id: Sub; emoji: string; title: string; text: string }[] = [
  { id: 'travel', emoji: '🧭', title: 'ভ্রমণ গাইড', text: 'দর্শনীয় স্থান — ইউনিয়নসহ লোকেশন, কীভাবে যাবেন, কখন যাবেন' },
  { id: 'tour', emoji: '🚌', title: 'ট্যুর সেবা', text: 'ট্রাভেল এজেন্ট, ট্যুর অপারেটর — সোশ্যাল পেজ, গুগল রিভিউ লিংক' },
];

const read = (): Sub => {
  try {
    return new URLSearchParams(location.search).get('sub') === 'tour' ? 'tour' : 'travel';
  } catch {
    return 'travel';
  }
};

/** Admin → ভ্রমণ গাইড: two options inside — ভ্রমণ গাইড (places) and ট্যুর সেবা (agencies). The choice stays in the URL (?sub=). */
export default function AdminTravel() {
  const [sub, setSubState] = useState<Sub>('travel');
  useEffect(() => {
    setSubState(read());
    const pop = () => setSubState(read());
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, []);
  function pick(s: Sub) {
    setSubState(s);
    try {
      const u = new URL(location.href);
      if (s === 'travel') u.searchParams.delete('sub');
      else u.searchParams.set('sub', s);
      history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    } catch {
      /* ignore */
    }
  }
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="tablist" aria-label="ভ্রমণ বিভাগ">
        {SUBS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={sub === s.id}
            onClick={() => pick(s.id)}
            className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${sub === s.id ? 'border-brand bg-brand/10' : 'border-line bg-surface hover:bg-overlay'}`}
            data-testid={`admin-travel-${s.id}`}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-overlay text-2xl" aria-hidden>
              {s.emoji}
            </span>
            <span className="min-w-0">
              <span className={`block font-extrabold ${sub === s.id ? 'text-brand' : 'text-ink'}`}>{s.title}</span>
              <span className="block text-xs text-ink-soft">{s.text}</span>
            </span>
          </button>
        ))}
      </div>
      <AdminListings key={sub} kind={sub} />
    </div>
  );
}
