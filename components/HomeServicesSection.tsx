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
  // totals shown on the স্বাস্থ্য সেবা tiles
  const [totals, setTotals] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    fetch('/api/health-services/counts')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setTotals({ hospitals: d.hospitals, doctors: d.doctors, tests: d.tests, pharmacy: d.pharmacies }))
      .catch(() => {});
  }, []);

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
      <div className="overflow-hidden rounded-3xl border border-rose-500/25 bg-gradient-to-br from-rose-500/10 via-surface to-surface p-4 sm:p-6" data-testid="home-health">
        <div className="flex items-start gap-3 sm:items-center sm:gap-4">
          <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-pink-500 text-2xl shadow-[0_8px_20px_rgba(244,63,94,0.3)] sm:h-14 sm:w-14 sm:text-3xl">
            🏥
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-bold leading-tight text-ink sm:text-xl">স্বাস্থ্য সেবা</h3>
            <p className="mt-0.5 text-sm text-ink-soft">কোন ডাক্তার কোথায় বসেন, টেস্টের খরচ কোথায় কত, রাতে কোন ফার্মেসি খোলা — তুলনা করে দেখুন।</p>
          </div>
          <Link
            href="/health"
            className="hidden shrink-0 items-center gap-1 rounded-full bg-rose-500/10 px-4 py-2 text-sm font-bold text-rose-300 transition hover:bg-rose-500/20 active:scale-95 sm:inline-flex"
            data-testid="home-health-all"
          >
            সব দেখুন <span aria-hidden>→</span>
          </Link>
        </div>
        {/* phones: a 2×2 grid; wider screens: four tiles with a one-line hint each */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:mt-5 sm:grid-cols-4 sm:gap-3">
          {[
            { tab: 'hospitals', emoji: '🏥', label: 'হাসপাতাল', unit: 'টি', hint: 'সরকারি-বেসরকারি, ঠিকানা ও ফোন', tone: 'bg-sky-500/15' },
            { tab: 'doctors', emoji: '👨‍⚕️', label: 'ডাক্তার', unit: ' জন', hint: 'কে কোথায় বসেন, চেম্বারের সময়', tone: 'bg-violet-500/15' },
            { tab: 'tests', emoji: '🧪', label: 'টেস্টের খরচ', unit: 'টি', hint: 'কোথায় কত — তুলনা করুন', tone: 'bg-amber-500/15' },
            { tab: 'pharmacy', emoji: '💊', label: 'ফার্মেসি', unit: 'টি', hint: 'রাতে খোলা ফার্মেসি খুঁজুন', tone: 'bg-emerald-500/15' },
          ].map((x) => (
            <Link
              key={x.tab}
              href={`/health?tab=${x.tab}`}
              className="group flex min-h-12 min-w-0 items-center gap-2.5 rounded-2xl border border-line bg-surface px-3 py-2.5 text-ink transition duration-200 hover:-translate-y-0.5 hover:border-rose-500/40 hover:shadow-[0_10px_24px_rgba(0,0,0,0.08)] active:scale-[0.97] sm:flex-col sm:items-start sm:gap-2 sm:p-4"
              data-testid={`home-health-${x.tab}`}
            >
              <span aria-hidden className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg sm:h-11 sm:w-11 sm:text-xl ${x.tone}`}>
                {x.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold sm:text-base">{x.label}</span>
                {totals && !(totals[x.tab] > 0) ? null : totals ? (
                  <span className="mt-0.5 block text-lg font-extrabold leading-tight text-rose-500 sm:text-2xl" data-testid={`home-health-count-${x.tab}`}>
                    {bnNum(totals[x.tab].toLocaleString('en-IN'))}
                    <span className="text-xs font-semibold text-ink-soft sm:text-sm">{x.unit}</span>
                  </span>
                ) : (
                  <span className="mt-0.5 block h-6 w-16 animate-pulse rounded bg-overlay sm:h-8" aria-hidden />
                )}
                <span className="mt-0.5 hidden text-xs leading-snug text-ink-soft sm:block">{x.hint}</span>
              </span>
              <span aria-hidden className="hidden text-sm font-bold text-rose-300 transition group-hover:translate-x-1 sm:block">
                দেখুন →
              </span>
            </Link>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-4 rounded-3xl border border-line bg-overlay p-4 sm:p-5 lg:flex-row lg:items-center">
        <div className="lg:w-[26rem] lg:shrink-0">
          <DistrictPicker value={area} onChange={pickArea} allLabel={{ division: 'সব বিভাগ', district: 'সব জেলা' }} />
        </div>
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:flex-wrap lg:pb-0" role="tablist" aria-label="সেবার ধরন">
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
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-bold transition ${
                  cat === c.key ? 'btn-gradient text-white' : 'bg-surface text-ink-soft ring-1 ring-inset ring-line hover:text-ink'
                }`}
              >
                <span aria-hidden>{c.emoji}</span> {c.label}
                {rows && <span className={cat === c.key ? 'text-white/80' : 'text-ink-soft/70'}>{bnNum(n)}</span>}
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
