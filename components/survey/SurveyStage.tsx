'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import Scene3D, { type Label3D } from '@/components/three/Scene3D';
import type { VoteData } from '@/components/three/voteYard';
import { castVote } from '@/lib/survey-client';
import { bnNum } from '@/lib/time';
import type { SurveyWithState } from '@/lib/types';

const load = () => import('@/components/three/voteYard');
/** the same colours as the boxes in the scene */
const TONES = ['#3b82f6', '#8b5cf6', '#f59e0b', '#ef4444', '#14b8a6', '#ec4899'];

/** One survey, large: the yard of ballot boxes, then the same answers as buttons, or the result as plain numbers. */
export default function SurveyStage({ survey: s, member, onVoted }: { survey: SurveyWithState; /** undefined while we don't know yet */ member: boolean | undefined; onVoted: (s: SurveyWithState) => void }) {
  const [pick, setPick] = useState<number | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    setPick(null);
    setError('');
  }, [s.id]);

  const res = s.results && (s.my_vote !== null || s.status === 'closed') ? s.results : null;
  const can = s.status === 'active' && member === true && s.in_scope !== false && s.my_vote === null;
  const sel = s.my_vote ?? pick;
  const data = useMemo<VoteData>(() => ({ id: s.id, n: s.options.length, pct: res?.per_option.map((o) => o.pct) ?? null, sel }), [s.id, s.options.length, res, sel]);
  const labels = useMemo<Label3D[]>(
    () =>
      s.options.map((o, i) => ({
        id: String(i),
        rank: i === sel ? 0 : 1,
        tone: i === sel ? 'on' : 'plain',
        text: <b>{res ? `${bnNum(res.per_option[i]?.pct ?? 0)}%` : bnNum(i + 1)}</b>,
      })),
    [s.options, res, sel]
  );
  const top = res ? Math.max(...res.per_option.map((o) => o.count)) : 0;

  async function vote(i: number) {
    if (busy !== null) return;
    setBusy(i);
    setPick(i);
    setError('');
    try {
      onVoted(await castVote(s.id, i));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ভোট দেওয়া যায়নি');
    } finally {
      setBusy(null);
    }
  }

  return (
    <article className="jk-card p-3 sm:p-5" data-testid="survey-stage" aria-labelledby={`sv-${s.id}`}>
      <div className="flex flex-wrap items-center gap-2 px-1 text-[13px] font-bold">
        <span className="rounded-full bg-overlay px-3 py-1 text-ink-soft">📍 {s.target_label}</span>
        {s.status === 'closed' ? <span className="rounded-full bg-overlay px-3 py-1 text-ink">শেষ হয়েছে</span> : <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[color:var(--chip-green-tx)]">● চলছে</span>}
        {s.my_vote !== null && <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[color:var(--chip-green-tx)]">✓ আপনি ভোট দিয়েছেন</span>}
      </div>
      <h2 id={`sv-${s.id}`} className="mt-2.5 px-1 text-xl font-bold leading-snug text-ink [overflow-wrap:anywhere] sm:text-2xl">
        {s.question}
      </h2>
      <div className="mt-3 grid gap-4 lg:gap-6 lg:has-[.jk3d]:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="min-w-0">
          <Scene3D
            load={load}
            data={data}
            labels={labels}
            label={res ? 'ভোটের থ্রিডি উঠান। যে বাক্সে ভোট বেশি, সেটা বেশি ভরা। সব সংখ্যা পাশের তালিকায় আছে।' : 'ভোটের থ্রিডি উঠান, প্রতিটা উত্তরের একটা বাক্স। উত্তরগুলো পাশের তালিকায় আছে।'}
            hint={res ? 'যত ভোট, বাক্স তত ভরা' : can ? 'নিচের উত্তরে এক চাপেই ভোট' : 'ভোটের পর বাক্স ভরে উঠবে'}
            height={res ? 'h-[320px] sm:h-[400px] lg:h-[440px]' : 'h-[250px] sm:h-[360px] lg:h-[440px]'}
            onPick={(id) => s.my_vote === null && setPick(Number(id) === pick ? null : Number(id))}
            flat={null}
          />
        </div>
        <div className="flex min-w-0 flex-col lg:justify-center">
          {res ? (
            <ol className="grid gap-2" data-testid="survey-results">
              {res.per_option.map((o, i) => (
                <li key={i} className={`rounded-2xl px-3.5 py-2.5 ${s.my_vote === i ? 'bg-emerald-500/15' : 'bg-overlay'}`}>
                  <p className="flex items-start gap-2.5">
                    <Num i={i} />
                    <span className="min-w-0 flex-1 self-center text-[15px] font-semibold leading-snug text-ink [overflow-wrap:anywhere]">
                      {o.option}
                      {s.my_vote === i && <span className="ml-1.5 whitespace-nowrap text-[13px] font-bold text-[color:var(--chip-green-tx)]">✓ আপনার ভোট</span>}
                    </span>
                    <span className="shrink-0 text-right leading-tight">
                      <b className="block text-lg text-ink">{bnNum(o.pct)}%</b>
                      <span className="block text-[13px] text-ink-soft">{bnNum(o.count)} ভোট</span>
                    </span>
                  </p>
                  <span className="mt-2 block h-2 overflow-hidden rounded-full bg-overlay-strong">
                    <span className="block h-full rounded-full" style={{ width: `${o.pct}%`, background: TONES[i % 6] }} />
                  </span>
                </li>
              ))}
              <li className="px-1 pt-1 text-sm text-ink-soft">
                মোট {bnNum(res.total)} জন ভোট দিয়েছেন।
                {top > 0 && res.per_option.filter((o) => o.count === top).length === 1 && (
                  <>
                    {' '}
                    সবচেয়ে বেশি ভোট: <b className="text-ink">{res.per_option.find((o) => o.count === top)?.option}</b>।
                  </>
                )}
              </li>
            </ol>
          ) : (
            <>
              {can && <p className="mb-2 px-1 text-[15px] font-bold text-ink">একটা উত্তরে চাপ দিন, ভোট হয়ে যাবে</p>}
              <ol className="grid gap-2">
                {s.options.map((o, i) => (
                  <li key={i}>
                    {can ? (
                      <button type="button" disabled={busy !== null} onClick={() => vote(i)} className={`jk-card flex min-h-14 w-full items-center gap-3 px-3.5 py-2.5 text-left disabled:opacity-60 ${pick === i ? 'outline outline-2 outline-amber-500' : ''}`} data-testid="survey-option">
                        <Num i={i} />
                        <span className="min-w-0 flex-1 text-base font-semibold leading-snug text-ink [overflow-wrap:anywhere]">{o}</span>
                        <span className="shrink-0 text-sm font-bold text-[color:var(--chip-blue-tx)]">{busy === i ? 'যাচ্ছে…' : 'ভোট দিন'}</span>
                      </button>
                    ) : (
                      <p className={`flex min-h-12 items-center gap-3 rounded-2xl bg-overlay px-3.5 py-2 ${pick === i ? 'outline outline-2 outline-amber-500' : ''}`}>
                        <Num i={i} />
                        <span className="min-w-0 text-[15px] font-semibold leading-snug text-ink [overflow-wrap:anywhere]">{o}</span>
                      </p>
                    )}
                  </li>
                ))}
              </ol>
              {error && (
                <p role="alert" className="mt-2 rounded-xl bg-red-500/10 px-3.5 py-2.5 text-sm font-semibold text-[color:var(--chip-red-tx)]">
                  {error}
                </p>
              )}
              {can && <p className="mt-2.5 px-1 text-[13px] leading-relaxed text-ink-soft">ভোট একবারই দেওয়া যায়, পরে বদলানো যায় না। ভোট দিলেই ফল দেখা যাবে।</p>}
              {member === false && s.status === 'active' && (
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <Link href="/register?returnTo=/surveys" className="jk-act min-h-12 flex-1" data-kind="main">
                    ভোট দিতে সদস্য হোন
                  </Link>
                  <Link href="/signin?returnTo=/surveys" className="inline-flex min-h-11 items-center px-2 text-[15px] font-bold text-[color:var(--chip-blue-tx)]">
                    লগইন
                  </Link>
                </div>
              )}
              {member && s.in_scope === false && s.status === 'active' && <p className="mt-3 rounded-2xl bg-amber-500/10 px-3.5 py-3 text-sm font-semibold leading-relaxed text-ink">এই জরিপ {s.target_label}-এর সদস্যদের জন্য। আপনার নিজ এলাকা আলাদা, তাই এখানে ভোট দেওয়া যাবে না।</p>}
            </>
          )}
        </div>
      </div>
    </article>
  );
}

function Num({ i }: { i: number }) {
  return (
    <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white" style={{ background: `color-mix(in srgb, ${TONES[i % 6]} 78%, #0f172a)` }}>
      {bnNum(i + 1)}
    </span>
  );
}
