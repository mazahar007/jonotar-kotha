'use client';

import Link from 'next/link';
import { useState } from 'react';
import { bnNum, timeAgoBn } from '@/lib/time';
import { BMD_PAGE } from '@/lib/weather/cap';
import { DISTRICT } from '@/lib/weather/places';
import { whenBn } from '@/lib/weather/time';
import { SEVERITY } from '@/lib/weather/words';
import type { OfficialAlert, Place } from '@/lib/weather/types';
import type { AlertState } from './useWeather';

function Meta({ a, now }: { a: OfficialAlert; now: number }) {
  return (
    <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
      <div className="flex gap-2">
        <dt className="shrink-0 text-ink-soft">দেওয়া হয়েছে:</dt>
        <dd className="font-semibold text-ink">{whenBn(a.sent, now)}</dd>
      </div>
      <div className="flex gap-2">
        <dt className="shrink-0 text-ink-soft">{a.until != null && a.until <= now ? 'মেয়াদ ছিল:' : 'মেয়াদ:'}</dt>
        <dd className="font-semibold text-ink">{a.until != null ? `${whenBn(a.until, now)} পর্যন্ত` : 'এখানে জানা যায়নি, মূল পাতায় দেখুন'}</dd>
      </div>
      {a.from > now && (
        <div className="flex gap-2">
          <dt className="shrink-0 text-ink-soft">শুরু:</dt>
          <dd className="font-semibold text-ink">{whenBn(a.from, now)}</dd>
        </div>
      )}
      {a.districts ? (
        <div className="flex gap-2 sm:col-span-2">
          <dt className="shrink-0 text-ink-soft">এলাকা:</dt>
          <dd className="font-semibold text-ink">{a.districts.length >= 60 ? 'প্রায় সারা দেশ' : a.districts.length ? a.districts.map((d) => DISTRICT[d].name).join(', ') : a.areas.join(', ') || 'লেখায় দেখুন'}</dd>
        </div>
      ) : a.areas.length ? (
        <div className="flex gap-2 sm:col-span-2">
          <dt className="shrink-0 text-ink-soft">এলাকা:</dt>
          <dd className="font-semibold text-ink">{a.areas.join(', ')}</dd>
        </div>
      ) : null}
    </dl>
  );
}

function Words({ a }: { a: OfficialAlert }) {
  return (
    <div lang={a.lang} className="mt-3 space-y-2 text-[15px] leading-relaxed text-ink">
      <p>{a.text}</p>
      {a.advice && <p className="font-semibold">{a.advice}</p>}
      {a.lang === 'en' && <p className="text-xs text-ink-soft">অধিদপ্তর এই সতর্কতা শুধু ইংরেজিতে দিয়েছে, তাই তাদের লেখাই রাখা হলো।</p>}
    </div>
  );
}

/** আবহাওয়া অধিদপ্তরের সতর্কতা: তাদের নিজের শিরোনাম, লেখা, সময় আর মেয়াদ, কিছু না বদলে */
export default function Alerts({ st, place, now, reload }: { st: AlertState; place: Place; now: number; reload: () => void }) {
  const [past, setPast] = useState(false);
  const checked = st.at ? `আবহাওয়া অধিদপ্তরের ফিড দেখা হয়েছে ${timeAgoBn(new Date(st.at).toISOString(), now)}` : '';
  return (
    <section id="alerts" className="wx-anchor space-y-3" aria-label="সরকারি আবহাওয়া সতর্কতা" data-testid="wx-alerts">
      {st.live.map((a) => {
        const s = SEVERITY[a.severity];
        const mine = !!a.districts?.includes(place.d);
        return (
          <article key={a.id} data-tone={s.tone} className="wx-tone rounded-3xl border p-4 sm:p-6" role={mine ? 'alert' : undefined} data-testid="wx-official">
            <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
              <span className="wx-tone-tx">⚠️ সরকারি সতর্কতা</span>
              <span className="wx-tone-tx rounded-full border border-current px-2.5 py-0.5 text-xs">মাত্রা: {s.name}</span>
              {mine && <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-xs text-white">{DISTRICT[place.d].name} এর মধ্যে পড়েছে</span>}
            </p>
            <h2 lang={a.lang} className="mt-2 text-lg font-bold leading-snug text-ink sm:text-xl">
              {a.headline}
            </h2>
            <Words a={a} />
            <Meta a={a} now={now} />
            <p className="mt-3 text-sm text-ink-soft">
              সূত্র: বাংলাদেশ আবহাওয়া অধিদপ্তর।{' '}
              <a href={a.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center font-bold text-brand underline underline-offset-2">
                মূল সতর্কতা দেখুন
              </a>
            </p>
          </article>
        );
      })}

      {st.state === 'loading' && !st.live.length && <div className="h-16 animate-pulse rounded-3xl bg-overlay" aria-label="সরকারি সতর্কতা দেখা হচ্ছে" />}

      {st.state === 'down' && (
        <div data-tone="amber" className="wx-tone flex flex-wrap items-center justify-between gap-3 rounded-3xl border p-4" role="status" data-testid="wx-alerts-down">
          <p className="min-w-0 flex-1 basis-64 text-sm leading-relaxed text-ink">
            <b>সরকারি সতর্কতা এখন আনা যাচ্ছে না।</b> এর মানে এই নয় যে কোনো সতর্কতা নেই। {st.at ? `শেষ দেখা হয়েছিল ${timeAgoBn(new Date(st.at).toISOString(), now)}। ` : ''}নিশ্চিত হতে অধিদপ্তরের পাতা দেখুন।
          </p>
          <span className="flex gap-2">
            <a href={BMD_PAGE} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl bg-[#2563eb] px-4 text-sm font-bold text-white">
              অধিদপ্তরের পাতা
            </a>
            <button type="button" onClick={reload} className="min-h-11 rounded-xl border border-line-strong px-4 text-sm font-bold text-ink">
              আবার দেখুন
            </button>
          </span>
        </div>
      )}

      {st.state === 'ok' && !st.live.length && (
        <div data-tone="green" className="wx-tone rounded-3xl border px-4 py-3 text-sm leading-relaxed text-ink" data-testid="wx-alerts-none">
          <b>✅ এখন চালু কোনো সরকারি সতর্কতা নেই।</b> <span className="text-ink-soft">{checked}।</span>
        </div>
      )}
      {st.state === 'ok' && st.live.length > 0 && <p className="px-1 text-xs text-ink-soft">{checked}</p>}

      <div className="flex flex-wrap gap-x-5 gap-y-1 px-1 text-sm">
        {st.past.length > 0 && (
          <button type="button" aria-expanded={past} onClick={() => setPast(!past)} className="min-h-11 font-bold text-brand" data-testid="wx-past">
            {past ? 'আগের সতর্কতা লুকান' : `আগের ${bnNum(st.past.length)}টি সতর্কতা`}
          </button>
        )}
        <Link href="/broadcasts" className="inline-flex min-h-11 items-center font-bold text-brand">
          এলাকার জরুরি ঘোষণা
        </Link>
      </div>
      {past && (
        <ul className="space-y-2">
          {st.past.map((a) => (
            <li key={a.id} className="rounded-2xl border border-line bg-surface p-4">
              <p className="text-xs font-bold text-ink-soft">মেয়াদ শেষ</p>
              <p lang={a.lang} className="mt-1 font-bold leading-snug text-ink">
                {a.headline}
              </p>
              <Meta a={a} now={now} />
              <a href={a.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-8 items-center text-sm font-bold text-brand underline underline-offset-2">
                মূল সতর্কতা দেখুন
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
