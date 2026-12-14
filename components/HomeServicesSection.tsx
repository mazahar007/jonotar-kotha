'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import DistrictPicker, { type DistrictValue } from './DistrictPicker';
import SampleSectionHead from './SampleSectionHead';
import { IconPhone } from './icons';
import { SERVICE_CATEGORIES, type Service } from '@/lib/service-types';
import { bnNum } from '@/lib/time';

const STORE_KEY = 'jk-services-district';
const SHOW = 9;

/** English digits for the tel: link, Bangla digits for display. */
const telOf = (phone: string) => phone.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/[^0-9+]/g, '');

/**
 * Home "সেবা ডিরেক্টরি": hospitals, police stations, fire service and
 * ambulance numbers for the chosen district (plus national hotlines), each
 * with a one-tap call button. Managed in admin → তথ্য ব্যবস্থাপনা → সেবা ডিরেক্টরি.
 */
export default function HomeServicesSection() {
  const [area, setArea] = useState<DistrictValue>({ division_id: 8, district_id: 1 });
  const [cat, setCat] = useState<string>('');
  const [rows, setRows] = useState<Service[] | null>(null);
  const [all, setAll] = useState(false);

  // Remember the visitor's district.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (saved && typeof saved === 'object') setArea(saved);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    let alive = true;
    setRows(null);
    setAll(false);
    const q = area.district_id ? `?district_id=${area.district_id}` : area.division_id ? `?division_id=${area.division_id}` : '';
    fetch(`/api/services${q}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => alive && setRows(Array.isArray(d) ? d : []))
      .catch(() => alive && setRows([]));
    return () => {
      alive = false;
    };
  }, [area.district_id, area.division_id]);

  function pickArea(v: DistrictValue) {
    setArea(v);
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(v));
    } catch {
      /* ignore */
    }
  }

  const list = (rows ?? []).filter((r) => !cat || r.category === cat);
  const shown = all ? list : list.slice(0, SHOW);
  const count = (k: string) => (rows ?? []).filter((r) => r.category === k).length;

  return (
    <section className="space-y-8">
      <SampleSectionHead
        badge="সেবা ডিরেক্টরি"
        color="teal"
        title="জরুরি সেবা,"
        gradient="এক ট্যাপে কল"
        subtext="জেলা বেছে নিন — হাসপাতাল, থানা, ফায়ার সার্ভিস আর অ্যাম্বুলেন্সের নম্বর এক জায়গায়। জাতীয় হটলাইনগুলো সব জেলাতেই দেখায়।"
        size="page"
        split
      />

      {/* স্বাস্থ্য সেবা — doctors, test prices, night pharmacies */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 rounded-3xl border border-rose-500/25 bg-gradient-to-br from-rose-500/10 to-transparent p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center" data-testid="home-health">
        <div className="min-w-0">
          <p className="text-lg font-bold text-ink">🏥 স্বাস্থ্য সেবা</p>
          <p className="text-sm text-ink-soft">কোন ডাক্তার কোথায় বসেন, টেস্টের খরচ কোথায় কত, রাতে কোন ফার্মেসি খোলা — তুলনা করে দেখুন।</p>
        </div>
        {/* phones: a 2×2 grid, so no button is cut off at the edge */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex">
          {[
            { tab: 'hospitals', emoji: '🏥', label: 'হাসপাতাল' },
            { tab: 'doctors', emoji: '👨‍⚕️', label: 'ডাক্তার' },
            { tab: 'tests', emoji: '🧪', label: 'টেস্টের খরচ' },
            { tab: 'pharmacy', emoji: '💊', label: 'ফার্মেসি' },
          ].map((x) => (
            <Link
              key={x.tab}
              href={`/health?tab=${x.tab}`}
              className="flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink transition hover:border-rose-500/40 hover:bg-overlay active:scale-[0.98] lg:whitespace-nowrap"
            >
              <span aria-hidden>{x.emoji}</span>
              <span className="truncate">{x.label}</span>
            </Link>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-4 rounded-3xl border border-line bg-overlay p-4 sm:p-5 lg:flex-row lg:items-center">
        <div className="lg:w-[26rem] lg:shrink-0">
          <DistrictPicker value={area} onChange={pickArea} allLabel={{ division: 'সব বিভাগ', district: 'সব জেলা' }} />
        </div>
        {/* phones: 3×2 tiles (all six visible, no sideways scroll); wider screens: pills */}
        <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap" role="tablist" aria-label="সেবার ধরন">
          {[{ key: '', label: 'সব', emoji: '✨' }, ...SERVICE_CATEGORIES].map((c) => {
            const n = c.key ? count(c.key) : (rows?.length ?? 0);
            return (
              <button
                key={c.key || 'all'}
                role="tab"
                aria-selected={cat === c.key}
                onClick={() => {
                  setCat(c.key);
                  setAll(false);
                }}
                className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-1.5 py-2 text-center text-[11px] font-bold leading-tight transition sm:flex-row sm:gap-1.5 sm:rounded-full sm:px-3.5 sm:text-xs ${
                  cat === c.key ? 'btn-gradient text-white shadow-md' : 'bg-surface text-ink-soft ring-1 ring-inset ring-line hover:text-ink'
                }`}
              >
                <span aria-hidden className="text-lg leading-none sm:text-sm">{c.emoji}</span>
                <span className="w-full break-words sm:w-auto sm:whitespace-nowrap">{c.key === 'other' ? 'হেল্পলাইন' : c.label}</span>
                {rows && <span className={`text-[10px] sm:text-xs ${cat === c.key ? 'text-white/80' : 'text-ink-soft/70'}`}>{bnNum(n)}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {rows === null ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-overlay" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-ink-soft">
          এই জেলার জন্য এই ধরনের কোনো নম্বর এখনো যোগ করা হয়নি।
        </p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="services-grid">
            {shown.map((s) => {
              const meta = SERVICE_CATEGORIES.find((c) => c.key === s.category) ?? SERVICE_CATEGORIES[4];
              return (
                <div key={s.id} className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 transition hover:border-line-strong">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-overlay text-2xl" aria-hidden>
                    {meta.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-bold leading-snug text-ink">{s.name}</p>
                    <p className="mt-0.5 truncate text-xs text-ink-soft">
                      {[s.address || null, s.district_id ? s.district_name : 'জাতীয়'].filter(Boolean).join(' · ')}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="font-bold tracking-wide text-ink" dir="ltr">
                        {bnNum(s.phone)}
                      </span>
                      {s.is_24h && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">২৪ ঘণ্টা</span>}
                    </p>
                  </div>
                  <a
                    href={`tel:${telOf(s.phone)}`}
                    aria-label={`${s.name} — কল করুন`}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg shadow-emerald-900/30 transition hover:bg-emerald-500"
                  >
                    <IconPhone className="h-5 w-5" />
                  </a>
                </div>
              );
            })}
          </div>
          {list.length > SHOW && (
            <div className="text-center">
              <button onClick={() => setAll((v) => !v)} className="rounded-full border border-line px-5 py-2.5 text-sm font-bold text-ink-soft transition hover:bg-overlay hover:text-ink">
                {all ? 'কম দেখুন' : `আরও ${bnNum(list.length - SHOW)}টি দেখুন`}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
