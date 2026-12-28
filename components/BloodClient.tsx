'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import BottomNav from '@/components/BottomNav';
import { bnNum } from '@/lib/time';
import LiveBloodStrip from '@/components/LiveBloodStrip';
import SectionHeader from '@/components/SectionHeader';
import Scene3D, { type Label3D } from '@/components/three/Scene3D';
import type { RackData } from '@/components/three/bloodRack';
import { IconDroplet, IconPin, IconSend } from '@/components/icons';
import { cleanGroup, donorsFor, type BloodGroup } from '@/lib/blood';
import { BLOOD_GROUPS, type BloodDonor } from '@/lib/types';

const load = () => import('@/components/three/bloodRack');

/**
 * রক্তদাতা: আট গ্রুপের থ্রিডি ব্যাগ। গ্রুপ বাছলে কারা দিতে পারেন সেটা দেখা যায়,
 * আর নিচের দাতার তালিকা সেই গ্রুপগুলোতেই ছোট হয়ে আসে।
 */
export default function BloodClient({ donors }: { donors: BloodDonor[] }) {
  const [need, setNeed] = useState<BloodGroup | null>(null);
  const active = useMemo(() => donors.filter((d) => d.is_active).map((d) => ({ d, g: cleanGroup(d.blood_group) })), [donors]);
  const count = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of active) if (x.g) m.set(x.g, (m.get(x.g) ?? 0) + 1);
    return m;
  }, [active]);
  const from = useMemo(() => (need ? donorsFor(need) : []), [need]);
  const rack = useMemo<RackData>(() => ({ groups: BLOOD_GROUPS.map((g) => ({ g, n: count.get(g) ?? 0 })), need, from }), [count, need, from]);
  const labels = useMemo<Label3D[]>(
    () => [
      ...BLOOD_GROUPS.map((g) => ({
        id: g,
        rank: 0,
        tone: (g === need ? 'on' : need && !from.includes(g) ? 'dim' : 'plain') as Label3D['tone'],
        text: (
          <>
            {g} <b>{bnNum(count.get(g) ?? 0)}</b>
          </>
        ),
      })),
      ...(need ? [{ id: 'need', rank: 0, tone: 'bad' as const, text: <>{need} রোগী</> }] : []),
    ],
    [count, need, from]
  );
  // নিজের গ্রুপের দাতা আগে, তারপর কাছেরজন
  const shown = useMemo(
    () =>
      active
        .filter((x) => !need || (x.g && from.includes(x.g)))
        .sort((a, b) => (need ? Number(b.g === need) - Number(a.g === need) : 0) || (a.d.distance_m ?? Infinity) - (b.d.distance_m ?? Infinity)),
    [active, need, from]
  );
  const pick = (g: string) => setNeed((n) => (n === g ? null : (g as BloodGroup)));

  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4">
        <SectionHeader
          gradient
          as="h1"
          icon={<IconDroplet className="h-6 w-6" />}
          tileClassName="bg-red-100 text-brand"
          title="রক্তদাতা এখনই"
          subtitle={
            <>
              আপনার আশেপাশে <span className="font-bold text-brand">{bnNum(active.length)} জন</span> দাতা
              সক্রিয়
            </>
          }
        />

        <LiveBloodStrip />

        <section className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_330px] lg:gap-7">
          <div className="min-w-0">
            <Scene3D
              load={load}
              data={rack}
              labels={labels}
              onPick={pick}
              label="আট গ্রুপের রক্তের ব্যাগ। ব্যাগে যত রক্ত, সেই গ্রুপের তত দাতা সক্রিয়।"
              hint="ব্যাগে যত রক্ত, তত দাতা সক্রিয়"
              height="h-[420px] sm:h-[440px] lg:h-[480px]"
              flat={
                <div className="grid h-52 grid-cols-8 items-end gap-2 rounded-3xl border border-line bg-surface p-4 sm:h-64 sm:gap-4 sm:p-6">
                  {BLOOD_GROUPS.map((g) => {
                    const n = count.get(g) ?? 0;
                    const max = Math.max(1, ...count.values());
                    return (
                      <button key={g} type="button" onClick={() => pick(g)} aria-pressed={need === g} aria-label={`${g}, ${bnNum(n)} জন দাতা`} className="flex h-full min-w-0 flex-col items-center justify-end gap-1.5">
                        <span className="text-sm font-bold text-ink">{bnNum(n)}</span>
                        <span className={`w-full rounded-t-lg ${need && !from.includes(g) ? 'bg-overlay-strong' : 'bg-red-600'}`} style={{ height: `${Math.max(3, (n / max) * 70)}%` }} />
                        <span className="text-xs font-bold text-ink">{g}</span>
                      </button>
                    );
                  })}
                </div>
              }
            />
          </div>

          <div className="flex min-w-0 flex-col justify-center">
            <h2 className="text-lg font-bold text-ink sm:text-xl">কোন গ্রুপের রক্ত লাগবে?</h2>
            <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-label="রক্তের গ্রুপ">
              {BLOOD_GROUPS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => pick(g)}
                  aria-pressed={need === g}
                  className={`min-h-12 rounded-xl text-base font-bold transition active:scale-95 ${
                    need === g ? 'bg-red-600 text-white shadow-lg shadow-red-600/25' : from.includes(g) ? 'bg-red-500/15 text-[color:var(--chip-red-tx)] ring-1 ring-inset ring-red-500/40' : 'bg-overlay text-ink hover:bg-overlay-strong'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
            <p className="mt-4 text-sm leading-relaxed text-ink" aria-live="polite" data-testid="blood-answer">
              {need ? (
                <>
                  <b>{need}</b> রোগী লোহিত রক্তকণিকা নিতে পারেন <b>{from.join(', ')}</b> থেকে। এখন এমন <b>{bnNum(shown.length)} জন</b> দাতা সক্রিয়।
                </>
              ) : (
                'গ্রুপ বাছলে দেখা যাবে কারা দিতে পারেন, আর নিচের তালিকায় শুধু তাঁরাই থাকবেন।'
              )}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">এটা সাধারণ নিয়ম। রক্ত দেওয়ার আগে হাসপাতালে ক্রসম্যাচ করতেই হবে।</p>
            <Link href={`/sos?purpose=blood${need ? `&group=${encodeURIComponent(need)}` : ''}#live-share`} className="btn-danger mt-5 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl py-3.5 font-bold text-white" data-testid="blood-request">
              <IconSend className="h-5 w-5" /> রক্তের জন্য অনুরোধ দিন
            </Link>
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">পরের পাতায় আপনার লোকেশন চালু করলে অনুরোধটা এই পাতার ওপরে সবাই দেখতে পাবেন।</p>
          </div>
        </section>

        <div className="mt-8 flex items-end justify-between gap-3">
          <h2 className="text-lg font-bold text-ink sm:text-xl">{need ? `${need} রোগীকে দিতে পারেন` : 'সক্রিয় দাতা'}</h2>
          {need && (
            <button type="button" onClick={() => setNeed(null)} className="min-h-10 shrink-0 text-sm font-bold text-brand underline underline-offset-2">
              সব দাতা দেখুন
            </button>
          )}
        </div>
        {shown.length === 0 && (
          <p className="mt-3 rounded-2xl border border-line bg-surface p-6 text-center text-sm text-ink-soft">
            {need ? 'এই মুহূর্তে মিল আছে এমন কোনো দাতা সক্রিয় নেই। ওপরের বোতামে অনুরোধ দিন।' : 'এখন কোনো দাতা সক্রিয় নেই।'}
          </p>
        )}
        <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3" data-testid="donor-list">
          {shown.map(({ d, g }) => (
            <div key={d.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4">
              <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-lg font-bold ${need && g === need ? 'bg-red-600 text-white' : 'bg-red-500/12 text-[color:var(--chip-red-tx)]'}`}>{g ?? d.blood_group}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-ink">{d.name}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-soft">
                  {d.distance_m != null && (
                    <span className="flex items-center gap-0.5">
                      <IconPin className="h-3.5 w-3.5" /> {bnNum(d.distance_m)} মি
                    </span>
                  )}
                  <span>{d.phone_masked}</span>
                </p>
                {need && <p className="mt-0.5 text-xs font-semibold text-ink-soft">{g === need ? 'একই গ্রুপ' : `${need} রোগীকে দেওয়া যায়`}</p>}
              </div>
              <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-300">
                <span className="blink-dot inline-block h-1.5 w-1.5 rounded-full bg-emerald-600" />
                সক্রিয়
              </span>
            </div>
          ))}
        </div>
      </main>
      <BottomNav />
    </>
  );
}
