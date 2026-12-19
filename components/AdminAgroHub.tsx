'use client';

import { useCallback, useEffect, useState } from 'react';
import AdminCropPrices from './AdminCropPrices';
import AdminListings from './AdminListings';
import { AgroAlertsPanel, AgroQAPanel, AgroTrustPanel } from './AdminAgroExtras';
import AdminAgroOptions from './AdminAgroOptions';
import type { HubOption } from '@/lib/agro-hub-extra';

type Sub = 'prices' | 'alerts' | 'qa' | 'trust' | 'coop' | 'services' | 'ads' | 'options';

const CARDS: { id: Exclude<Sub, 'ads' | 'options'>; emoji: string; title: string; text: string; badge?: 'coop' | 'agrosvc' }[] = [
  { id: 'prices', emoji: '🌾', title: 'ইউনিয়নভিত্তিক ফসলের দাম', text: 'ফসলের তালিকা আর সদস্যদের জানানো দাম — ভুল/স্প্যাম দাম মুছে দিন' },
  { id: 'alerts', emoji: '📢', title: 'মৌসুমি সতর্কবার্তা', text: 'এলাকা ধরে বীজ বোনা, সার, বন্যা-খরার সতর্কতা — চাইলে নোটিফিকেশনও যায়' },
  { id: 'qa', emoji: '🧑‍🌾', title: 'কৃষি পরামর্শ — প্রশ্নোত্তর', text: 'প্রশ্ন ও উত্তর লুকান / মুছুন; উত্তর দিন; পরামর্শদাতা যোগ করুন' },
  { id: 'trust', emoji: '✅', title: 'যাচাইকৃত বিক্রেতা ও রেটিং', text: 'বিশ্বস্ত বিক্রেতাকে ব্যাজ দিন; ভুয়া রেটিং মুছুন' },
  { id: 'coop', emoji: '🤝', title: 'যৌথ বিক্রি', text: 'সদস্যদের খোলা গ্রুপ অনুমোদন করুন; নিজেও গ্রুপ খুলুন', badge: 'coop' },
  { id: 'services', emoji: '🏛️', title: 'সরকারি কৃষি সেবা', text: 'কৃষি অফিস, ভর্তুকি, ঋণ, প্রশিক্ষণ — উৎসের লিংকসহ যোগ করুন', badge: 'agrosvc' },
];

const read = (): Sub | null => {
  try {
    const s = new URLSearchParams(location.search).get('sub');
    return s && [...CARDS.map((c) => c.id), 'ads', 'options'].includes(s) ? (s as Sub) : null;
  } catch {
    return null;
  }
};

/**
 * Admin → এগ্রো বিজনেস হাব: six cards (2 columns × 3). Each opens on its own page inside this tab with a
 * "← এগ্রো বিজনেস হাব" back button; the page is kept in the URL (?sub=…) so reload and the browser's back work.
 */
export default function AdminAgroHub() {
  const [sub, setSubState] = useState<Sub | null>(null);
  const [pending, setPending] = useState<Record<string, number>>({});
  const [extra, setExtra] = useState<HubOption[]>([]);

  const setSub = useCallback((s: Sub | null) => {
    setSubState(s);
    try {
      const u = new URL(location.href);
      if (s) u.searchParams.set('sub', s);
      else u.searchParams.delete('sub');
      history.pushState(history.state, '', u.pathname + u.search + u.hash);
      window.scrollTo({ top: 0 });
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    setSubState(read());
    const pop = () => setSubState(read());
    // clicking "এগ্রো বিজনেস হাব" in the sidebar again goes back to the six cards
    const tab = (e: Event) => {
      if ((e as CustomEvent).detail === 'agro') setSubState(null);
    };
    window.addEventListener('popstate', pop);
    window.addEventListener('jk-admin-tab', tab);
    return () => {
      window.removeEventListener('popstate', pop);
      window.removeEventListener('jk-admin-tab', tab);
    };
  }, []);

  useEffect(() => {
    if (sub) return;
    fetch(`/api/agro/hub-options?fresh=${Date.now()}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setExtra(Array.isArray(d) ? d : []))
      .catch(() => {});
    fetch(`/api/admin/listings?kind=agro&status=pending&limit=1&fresh=${Date.now()}`)
      .then((r) => r.json())
      .then((d) => setPending(d?.pending ?? {}))
      .catch(() => {});
  }, [sub]);

  const title = sub === 'ads' ? '📢 বেচা-কেনার বিজ্ঞাপন' : sub === 'options' ? '➕ হাবের নতুন অপশন' : CARDS.find((c) => c.id === sub);

  return (
    <div className="space-y-4" data-testid="admin-agro-hub">
      {sub === null ? (
        <>
          <div className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="text-lg font-extrabold text-ink">🌾 এগ্রো বিজনেস হাব</h2>
            <p className="text-sm text-ink-soft">যেটা চালাতে চান সেটায় চাপুন — প্রতিটা আলাদা পেজে খোলে।</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2" data-testid="agro-hub-cards">
            {CARDS.map((c) => {
              const n = c.badge ? pending[c.badge] ?? 0 : 0;
              return (
                <button key={c.id} type="button" onClick={() => setSub(c.id)} className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 text-left transition hover:-translate-y-0.5 hover:border-emerald-500/50 hover:shadow-lg" data-testid={`agro-card-${c.id}`}>
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-3xl" aria-hidden>
                    {c.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 font-bold text-ink group-hover:text-emerald-600">
                      {c.title}
                      {n > 0 && <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">{n} অপেক্ষায়</span>}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">{c.text}</span>
                  </span>
                  <span className="text-xl text-ink-soft" aria-hidden>
                    ›
                  </span>
                </button>
              );
            })}
            {extra.map((o, i) => (
              <a key={`${o.href}-${i}`} href={o.href} target={o.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 text-left transition hover:-translate-y-0.5 hover:border-emerald-500/50 hover:shadow-lg" data-testid="agro-card-custom">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-3xl" aria-hidden>
                  {o.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-ink group-hover:text-emerald-600">{o.title}</span>
                  <span className="mt-0.5 block truncate text-xs text-ink-soft">{o.text || o.href}</span>
                </span>
                <span className="text-xl text-ink-soft" aria-hidden>
                  ↗
                </span>
              </a>
            ))}
            <button type="button" onClick={() => setSub('options')} className="flex min-h-[5.5rem] items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-strong text-sm font-bold text-ink-soft hover:border-emerald-500/60 hover:text-emerald-600" data-testid="agro-card-options">
              ＋ নতুন অপশন যোগ / পরিচালনা করুন
            </button>
          </div>
          <button type="button" onClick={() => setSub('ads')} className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-line bg-surface/60 p-3 text-left hover:border-emerald-500/50" data-testid="agro-card-ads">
            <span className="text-2xl" aria-hidden>
              📢
            </span>
            <span className="min-w-0 flex-1">
              <b className="text-ink">বেচা-কেনার বিজ্ঞাপন</b>
              {(pending.agro ?? 0) > 0 && <span className="ml-2 rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">{pending.agro} অপেক্ষায়</span>}
              <span className="block text-xs text-ink-soft">ফসল, যন্ত্র ভাড়া, গবাদিপশু ইত্যাদির বিজ্ঞাপন অনুমোদন / সম্পাদনা</span>
            </span>
            <span className="text-xl text-ink-soft" aria-hidden>
              ›
            </span>
          </button>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => setSub(null)} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-sm font-bold text-ink hover:bg-overlay" data-testid="agro-back">
              ← এগ্রো বিজনেস হাব
            </button>
            <h2 className="text-lg font-extrabold text-ink">{typeof title === 'string' ? title : `${title?.emoji} ${title?.title}`}</h2>
          </div>
          {sub === 'prices' && <AdminCropPrices bare />}
          {sub === 'alerts' && <AgroAlertsPanel />}
          {sub === 'qa' && <AgroQAPanel />}
          {sub === 'trust' && <AgroTrustPanel />}
          {sub === 'coop' && <AdminListings key="coop" kind="coop" />}
          {sub === 'services' && <AdminListings key="agrosvc" kind="agrosvc" />}
          {sub === 'ads' && <AdminListings key="agro" kind="agro" />}
          {sub === 'options' && <AdminAgroOptions />}
        </>
      )}
    </div>
  );
}
