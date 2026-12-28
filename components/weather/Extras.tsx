'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { bnNum, timeAgoBn } from '@/lib/time';
import { getSea } from '@/lib/weather/api';
import { FFWC, SIGNALS, SIGNAL_SOURCE, SOURCES } from '@/lib/weather/guide';
import { dayName } from '@/lib/weather/time';
import { farm, heeds, n0, n1, tips } from '@/lib/weather/words';
import type { Air, Forecast, Sea } from '@/lib/weather/types';
import { Block, Bone, Fail, useSeen } from './ui';
import { useFresh } from './useWeather';

const Sea3D = dynamic(() => import('./Small3D').then((m) => m.Sea3D), { ssr: false, loading: () => <div className="wx-seabox" /> });

export function Heeds({ f, air }: { f: Forecast; air: Air | null }) {
  const list = heeds(f, air);
  if (!list.length) return null;
  return (
    <section id="heed" className="wx-anchor" aria-labelledby="heed-h" data-testid="wx-heed">
      <h2 id="heed-h" className="px-1 text-xl font-bold text-ink">
        খেয়াল রাখুন
      </h2>
      <p className="mt-1 px-1 text-sm text-ink-soft">পূর্বাভাসের সংখ্যা দেখে আমাদের হিসাব, সরকারি সতর্কতা নয়।</p>
      <ul className="mt-3 grid gap-3 md:grid-cols-2">
        {list.map((h) => (
          <li key={h.key} data-tone={h.tone} className="wx-tone flex gap-3 rounded-2xl border p-4">
            <span className="text-2xl" aria-hidden>
              {h.icon}
            </span>
            <span className="min-w-0">
              <b className="block leading-snug text-ink">{h.title}</b>
              <span className="mt-1 block text-sm leading-relaxed text-ink">{h.text}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const GOOD = { yes: ['green', '✓'], mid: ['amber', '•'], no: ['red', '!'] } as const;

export function Tips({ f, air, warned }: { f: Forecast; air: Air | null; warned: boolean }) {
  const t = tips(f, air, warned);
  if (!t.list.length) return null;
  return (
    <Block id="tips" icon="🎒" title={`${t.name}কের দিনের কাজ`} note="দিনের আলো থাকা ঘণ্টাগুলোর পূর্বাভাস ধরে।">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {t.list.map((x) => (
          <li key={x.name} data-tone={GOOD[x.good][0]} className="flex items-center gap-3 rounded-2xl border border-line bg-overlay p-4 lg:flex-col lg:items-start">
            <span className="text-3xl" aria-hidden>
              {x.icon}
            </span>
            <span className="min-w-0">
              <span className="block text-sm text-ink-soft">{x.name}</span>
              <b className="wx-tone-tx block text-base leading-snug">
                <span aria-hidden>{GOOD[x.good][1]} </span>
                {x.verdict}
              </b>
              <span className="block text-xs leading-relaxed text-ink-soft">{x.why}</span>
            </span>
          </li>
        ))}
      </ul>
    </Block>
  );
}

export function Farm({ f }: { f: Forecast }) {
  const x = farm(f);
  const need = x.et0 != null ? x.et0 - x.rain : null;
  const rows: [string, string, string][] = [
    ['৩ দিনে বৃষ্টি', n1(x.rain, ' মিমি'), x.rain >= 44 ? 'জমির নালা খুলে রাখুন, সার দেওয়া পিছিয়ে দিন।' : x.rain < 2 ? 'বৃষ্টির ভরসায় সেচ বন্ধ রাখবেন না।' : ''],
    ['স্প্রে করার সময়', x.spray ?? 'ভালো সময় নেই', x.spray ? `${x.name}, বাতাস কম, পরের ৪ ঘণ্টা শুকনা` : `${x.name} বাতাস, গরম বা বৃষ্টি বাধা দিতে পারে`],
    ['ফসল শুকানোর সময়', x.drying ?? 'ভালো সময় নেই', x.drying ? `${x.name}, রোদ আছে, বাতাস শুকনা` : `${x.name} রোদ কম বা বাতাস ভেজা`],
  ];
  if (x.et0 != null)
    rows.push(['মাটি থেকে উড়ে যাবে', n1(x.et0, ' মিমি'), need != null && need > 5 ? `৩ দিনে বৃষ্টির চেয়ে প্রায় ${n0(need)} মিমি বেশি পানি উড়বে, সেচের দরকার দেখুন।` : '৩ দিনের বৃষ্টি আর উড়ে যাওয়া পানি কাছাকাছি বা বৃষ্টি বেশি।']);
  return (
    <Block id="farm" icon="🌾" title="কৃষকের জন্য" note="ওষুধ দেওয়ার আগে বোতলের নিয়ম আর উপজেলা কৃষি অফিসের পরামর্শ মেনে চলুন।">
      <dl className="grid gap-3 sm:grid-cols-2">
        {rows.map(([k, v, why]) => (
          <div key={k} className="rounded-2xl bg-overlay p-4">
            <dt className="text-sm text-ink-soft">{k}</dt>
            <dd className="mt-0.5 text-lg font-bold leading-snug text-ink">{v}</dd>
            {why && <dd className="mt-1 text-sm leading-relaxed text-ink-soft">{why}</dd>}
          </div>
        ))}
      </dl>
      <p className="mt-3 flex flex-wrap gap-x-5 text-sm">
        <Link href="/agro" className="inline-flex min-h-11 items-center font-bold text-brand">
          মৌসুমি কৃষি সতর্কবার্তা
        </Link>
        <Link href="/agro/qa" className="inline-flex min-h-11 items-center font-bold text-brand">
          কৃষি পরামর্শ চান
        </Link>
      </p>
    </Block>
  );
}

/** ঢেউয়ের উচ্চতার কথা (WMO-র সাগরের অবস্থার ধাপ) */
const wave = (m: number | null) => (m == null ? '' : m < 0.5 ? 'শান্ত' : m < 1.25 ? 'অল্প ঢেউ' : m < 2.5 ? 'মাঝারি ঢেউ' : m < 4 ? 'উত্তাল' : 'খুব উত্তাল');

export function SeaBlock({ now }: { now: number }) {
  const [ref, seen] = useSeen<HTMLDivElement>();
  const [sea, setSea] = useState<Sea | null>(null);
  const [old, setOld] = useState(false);
  const [bad, setBad] = useState(false);
  const [spot, setSpot] = useState('coxsbazar');
  const [flat, setFlat] = useState(false);
  const load = useCallback((force = false) => {
    setBad(false);
    getSea(force)
      .then((r) => (setSea(r.data), setOld(r.old)))
      .catch(() => setBad(true));
  }, []);
  useEffect(() => {
    if (seen) load();
  }, [seen, load]);
  useFresh(load, 61 * 60e3, seen);
  const at = sea?.points.find((p) => p.id === spot && p.now != null) ?? sea?.points.find((p) => p.now != null);
  return (
    <div ref={ref}>
      <Block id="sea" icon="🌊" title="জেলে ও উপকূলের জন্য" note="সাগরে যাওয়ার আগে ওপরের সরকারি সতর্কতা আর বন্দরের সংকেত আগে দেখুন। এখানে ঢেউ কম দেখালেও সংকেত থাকলে যাবেন না।">
        {bad ? (
          <Fail text="সাগরের ঢেউয়ের তথ্য এখন আনা যাচ্ছে না।" onRetry={() => load(true)} />
        ) : !sea ? (
          <Bone className="h-56" />
        ) : (
          <>
            {at && !flat && (
              <figure className="mb-3">
                <Sea3D h={at.now!} period={at.period ?? 7} onFail={() => setFlat(true)} />
                <figcaption className="mt-2 text-xs leading-relaxed text-ink-soft">
                  <b className="text-sm text-ink">
                    {at.name}: {n1(at.now, ' মিটার')} ঢেউ{at.period != null ? `, ${n0(at.period)} সেকেন্ড পরপর` : ''}।
                  </b>{' '}
                  মানুষ (১.৭ মিটার), নৌকা আর ঢেউয়ের উচ্চতা একই মাপে আঁকা। দুই ঢেউয়ের মাঝের দূরত্ব আসলে আরও বেশি। নিচের তালিকায় জায়গা বদলান।
                </figcaption>
              </figure>
            )}
            <ul className="divide-y divide-[var(--line)]" data-testid="wx-sea">
              {sea.points.map((p) => (
                <li key={p.id}>
                  <button type="button" aria-pressed={at?.id === p.id} disabled={p.now == null} onClick={() => setSpot(p.id)} className={`flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl px-2 py-3 text-left transition hover:bg-overlay ${at?.id === p.id && !flat ? 'bg-overlay' : ''}`}>
                    <span className="min-w-0">
                      <b className="block text-ink">{p.name}</b>
                      <span className="text-xs text-ink-soft">
                        {p.days
                          .slice(1)
                          .filter((d) => d.max != null)
                          .map((d) => `${dayName(d.at, now)} ${n1(d.max)} মি`)
                          .join(', ')}
                        {p.sst != null ? `, পানি ${n0(p.sst, '°')}` : ''}
                      </span>
                    </span>
                    <span className="text-right">
                      <b className="text-lg text-ink">{n1(p.now, ' মিটার')}</b>
                      <span className="block text-xs text-ink-soft">{wave(p.now)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-ink-soft">
              {old ? 'নতুন তথ্য আনা যায়নি, এটা আগের। ' : ''}তীর থেকে কয়েক কিলোমিটার ভেতরের ঢেউ, মডেলের হিসাব। নেওয়া হয়েছে {timeAgoBn(new Date(sea.fetched).toISOString(), now)}। উৎস: Open-Meteo। নৌ চলাচলের জন্য নয়।
            </p>
          </>
        )}
      </Block>
    </div>
  );
}

export function Guide() {
  return (
    <Block id="signals" icon="🚩" title="সমুদ্রবন্দরের সংকেতের মানে" note="সংকেত দেয় শুধু আবহাওয়া অধিদপ্তর। এখন কোনো সংকেত আছে কি না, পাতার ওপরের সরকারি সতর্কতায় দেখুন।">
      <ul className="space-y-2">
        {SIGNALS.map((s) => (
          <li key={s.no} data-tone={s.level === 3 ? 'red' : s.level === 2 ? 'orange' : 'amber'} className="flex items-start gap-3 rounded-2xl bg-overlay p-3">
            <b className="wx-tone wx-tone-tx min-w-16 rounded-xl border px-2 py-1.5 text-center text-sm">{s.no}</b>
            <span className="min-w-0 text-sm leading-relaxed text-ink">
              <b>{s.name}</b>
              {s.wind ? <span className="text-ink-soft"> (বাতাস ঘণ্টায় {s.wind})</span> : null}
              <span className="block text-ink-soft">{s.text}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-ink-soft">
        সূত্র:{' '}
        <a href={SIGNAL_SOURCE} target="_blank" rel="noopener noreferrer" className="font-bold text-brand underline">
          বাংলা ট্রিবিউন
        </a>
        । বিপদে জাতীয় জরুরি নম্বর{' '}
        <a href="tel:999" className="font-bold text-brand underline">
          ৯৯৯
        </a>
        ।
      </p>
    </Block>
  );
}

export function Sources() {
  return (
    <Block id="sources" icon="ℹ️" title="তথ্য কোথা থেকে আসে">
      <ul className="space-y-3 text-sm leading-relaxed">
        {SOURCES.map((s) => (
          <li key={s.name}>
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-bold text-brand underline underline-offset-2">
              {s.name}
            </a>
            <span className="text-ink">: {s.what}</span> <span className="text-ink-soft">({s.license})</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm leading-relaxed text-ink-soft">
        নিজের অবস্থান দিলে সেটা প্রায় ১ কিলোমিটার পর্যন্ত মোটা করে শুধু আবহাওয়ার উৎসে পাঠানো হয়, আমাদের সার্ভারে নয়। নদীর পানি আর বন্যার সরকারি খবর{' '}
        <a href={FFWC} target="_blank" rel="noopener noreferrer" className="font-bold text-brand underline">
          বন্যা পূর্বাভাস ও সতর্কীকরণ কেন্দ্রে
        </a>
        , আর এলাকার মানুষের জানানো পানি ওঠা জায়গা{' '}
        <Link href="/map" className="font-bold text-brand underline">
          আমাদের ম্যাপে
        </Link>
        । মোট {bnNum(SOURCES.length)}টি উৎসের কোনোটি বন্ধ থাকলে শুধু সেই অংশে লেখা থাকবে, বাকিটা চলবে।
      </p>
    </Block>
  );
}
