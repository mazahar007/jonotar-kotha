'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import DistrictPicker, { type DistrictValue } from './DistrictPicker';
import SampleSectionHead from './SampleSectionHead';
import { IconPhone } from './icons';
import { Tile } from './ui/ServiceTile';
import { CardSkeletons, EmptyBox, FilterChips, bnCount } from './ui/kit';
import { SERVICE_CATEGORIES, type Service } from '@/lib/service-types';
import { bnNum } from '@/lib/time';

const STORE_KEY = 'jk-services-district';
const SHOW = 6;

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
    <section className="space-y-5">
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
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4" data-testid="home-health">
        {(
          [
            { tab: 'hospitals', icon: 'health', label: 'হাসপাতাল', unit: 'টি', tone: 'blue' },
            { tab: 'doctors', icon: 'doctor', label: 'ডাক্তার', unit: ' জন', tone: 'teal' },
            { tab: 'tests', icon: 'test', label: 'টেস্টের দাম', unit: 'টি', tone: 'violet' },
            { tab: 'pharmacy', icon: 'pharmacy', label: 'ফার্মেসি', unit: 'টি', tone: 'green' },
          ] as const
        ).map((x) => (
          <Link key={x.tab} href={`/health?tab=${x.tab}`} className="jk-card flex min-w-0 items-center gap-3 p-3 sm:p-4" data-testid={`home-health-${x.tab}`}>
            <Tile icon={x.icon} tone={x.tone} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold text-ink sm:text-base">{x.label}</span>
              {totals === null ? (
                <span className="mt-1 block h-4 w-14 animate-pulse rounded bg-overlay-strong" aria-hidden />
              ) : (
                totals[x.tab] > 0 && (
                  <span className="block text-sm text-ink-soft sm:text-[15px]" data-testid={`home-health-count-${x.tab}`}>
                    {bnCount(totals[x.tab])}
                    {x.unit}
                  </span>
                )
              )}
            </span>
          </Link>
        ))}
      </div>

      <h3 className="pt-1 text-lg font-bold text-ink">জরুরি নম্বর</h3>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5 lg:grid-cols-[24rem_minmax(0,1fr)] lg:items-center lg:gap-4">
        <DistrictPicker value={area} onChange={pickArea} allLabel={{ division: 'সব বিভাগ', district: 'সব জেলা' }} />
        <FilterChips
          value={cat}
          onChange={(k) => {
            setCat(k);
            setAll(false);
          }}
          label="সেবার ধরন"
          options={[{ value: '', label: 'সব', n: rows?.length }, ...SERVICE_CATEGORIES.map((c) => ({ value: c.key as string, label: c.label, emoji: c.emoji, n: rows ? count(c.key) : undefined }))]}
        />
      </div>

      {rows === null ? (
        <CardSkeletons n={3} className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3" />
      ) : list.length === 0 ? (
        <EmptyBox emoji="☎️" title="এই জেলায় এই ধরনের নম্বর এখনো নেই" text="পাশের জেলা বা “সব” বেছে দেখুন। জরুরি হলে ৯৯৯।" />
      ) : (
        <>
          <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3" data-testid="services-grid">
            {shown.map((s) => {
              const meta = SERVICE_CATEGORIES.find((c) => c.key === s.category) ?? SERVICE_CATEGORIES[4];
              return (
                <div key={s.id} className="jk-card flex items-center gap-3 p-3 sm:p-3.5">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-overlay text-2xl" aria-hidden>
                    {meta.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[15px] font-bold leading-snug text-ink">{s.name}</p>
                    <p className="mt-0.5 truncate text-sm text-ink-soft">{[s.address || (s.district_id ? s.district_name : 'সারা দেশ'), s.is_24h ? '২৪ ঘণ্টা' : null].filter(Boolean).join(', ')}</p>
                  </div>
                  <a href={`tel:${telOf(s.phone)}`} aria-label={`${s.name}, ${bnNum(s.phone)} নম্বরে কল করুন`} className="jk-act" data-kind="call">
                    <IconPhone className="h-[18px] w-[18px]" /> {bnNum(s.phone)}
                  </a>
                </div>
              );
            })}
          </div>
          {list.length > SHOW && (
            <div className="text-center">
              <button onClick={() => setAll((v) => !v)} className="jk-act">
                {all ? 'কম দেখুন' : `আরও ${bnNum(list.length - SHOW)}টি দেখুন`}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
