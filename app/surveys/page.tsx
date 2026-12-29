'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import BottomNav from '@/components/BottomNav';
import SectionHeader from '@/components/SectionHeader';
import SurveyStage from '@/components/survey/SurveyStage';
import { EmptyBox, FilterChips } from '@/components/ui/kit';
import { getStoredToken, useMember } from '@/lib/member';
import { SURVEY_IDEAS } from '@/lib/survey-ideas';
import { bnNum } from '@/lib/time';
import type { SurveyWithState } from '@/lib/types';

const STEPS = [
  ['🏠', 'নিজ এলাকা ঠিক রাখুন', 'প্রোফাইলে যে নিজ এলাকা দেওয়া, সেই এলাকার জরিপেই ভোট দেওয়া যায়।'],
  ['🗳️', 'একটা উত্তরে চাপ দিন', 'প্রতি জরিপে একজনের একটাই ভোট। দিলে ১ পয়েন্ট পাবেন।'],
  ['📊', 'ফল দেখুন', 'ভোট দিলেই ফল খোলে। জরিপ শেষ হলে সবাই দেখতে পান।'],
];

export default function SurveysPage() {
  const { member } = useMember();
  const [all, setAll] = useState<SurveyWithState[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<'active' | 'closed'>('active');
  const [open, setOpen] = useState<number | null>(null);
  /** 'all', 'mine', or one area's name */
  const [area, setArea] = useState('all');
  const stage = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const token = getStoredToken();
      const res = await fetch('/api/surveys?closed=1', { headers: token ? { 'x-member-token': token } : {}, cache: 'no-store' });
      const data = await res.json();
      if (!Array.isArray(data)) throw new Error();
      setAll(data);
      const want = Number(new URLSearchParams(location.search).get('s'));
      const hit = data.find((s: SurveyWithState) => s.id === want);
      if (hit) {
        setOpen((x) => x ?? hit.id);
        setTab(hit.status);
      } else if (!data.some((s: SurveyWithState) => s.status === 'active') && data.length) setTab('closed');
    } catch {
      setAll([]);
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load, member]);

  const n = useMemo(() => ({ active: all?.filter((s) => s.status === 'active').length ?? 0, closed: all?.filter((s) => s.status === 'closed').length ?? 0 }), [all]);
  // the ones this member can still answer come first
  const inTab = useMemo(() => (all ?? []).filter((s) => s.status === tab), [all, tab]);
  const list = useMemo(() => inTab.filter((s) => area === 'all' || (area === 'mine' ? s.in_scope === true : s.target_label === area)).sort((a, b) => weight(a) - weight(b)), [inTab, area]);
  // every area's surveys are here for everyone; the member's own area leads the row
  const areas = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of inTab) m.set(s.target_label, (m.get(s.target_label) ?? 0) + 1);
    const own = inTab.filter((s) => s.in_scope === true).length;
    return m.size < 2 ? [] : [...(member ? [{ value: 'mine', label: 'আমার এলাকা', emoji: '🏠', n: own }] : []), { value: 'all', label: 'সব এলাকা', n: inTab.length }, ...[...m].map(([label, n]) => ({ value: label, label, n }))];
  }, [inTab, member]);
  const now = list.find((s) => s.id === open) ?? list[0] ?? null;
  // a vote moves a survey down the order; the one being read must stay where it is
  const show = (id: number) => {
    setOpen(id);
    stage.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4">
        <SectionHeader as="h1" gradient mark={['poll', 'violet']} title="এলাকার জরিপ" subtitle="রাস্তা, পানি, বিদ্যুৎ, বাজারদর: নিজের এলাকার প্রশ্নে এক চাপে মত দিন, আর দেখুন বাকিরা কী বলছেন।" />

        {(n.active > 0 || n.closed > 0) && (
          <div className="mt-4">
            <FilterChips
              value={tab}
              onChange={(v) => {
                setTab(v as 'active' | 'closed');
                setArea('all');
                setOpen(null);
              }}
              label="কোন জরিপ"
              testId="survey-tabs"
              options={[
                { value: 'active', label: 'চলছে', n: n.active, dot: 'bg-emerald-500' },
                { value: 'closed', label: 'শেষ হয়েছে, ফল দেখুন', n: n.closed, dot: 'bg-slate-400' },
              ]}
            />
          </div>
        )}

        {areas.length > 0 && (
          <div className="mt-1.5">
            <FilterChips
              value={area}
              onChange={(v) => {
                setArea(v);
                setOpen(null);
              }}
              label="কোন এলাকার জরিপ"
              testId="survey-areas"
              options={areas}
            />
          </div>
        )}

        <div ref={stage} className="mt-3 scroll-mt-28">
          {all === null ? (
            <div aria-hidden className="h-[560px] animate-pulse rounded-3xl bg-overlay" />
          ) : failed ? (
            <EmptyBox emoji="📡" title="জরিপ আনা যায়নি" text="ইন্টারনেট দেখে আবার চেষ্টা করুন।">
              <button type="button" onClick={() => void load()} className="jk-act" data-kind="main">
                আবার চেষ্টা করুন
              </button>
            </EmptyBox>
          ) : now ? (
            <SurveyStage
              survey={now}
              member={member === undefined ? undefined : !!member}
              onVoted={(u) => {
                setOpen(u.id);
                setAll((xs) => xs?.map((x) => (x.id === u.id ? { ...x, ...u } : x)) ?? xs);
              }}
            />
          ) : (
            <EmptyBox emoji="🗳️" title={area !== 'all' ? 'এই এলাকায় এখন কোনো জরিপ নেই' : tab === 'active' ? 'এখন কোনো জরিপ চলছে না' : 'এখনো কোনো জরিপ শেষ হয়নি'} text={area !== 'all' ? 'ওপরে “সব এলাকা” চাপলে বাকি এলাকার জরিপ দেখতে পাবেন।' : tab === 'active' ? 'নতুন জরিপ শুরু হলে এখানেই দেখা যাবে।' : 'শেষ হলে ফল এখানে থাকবে।'} testId="survey-empty" />
          )}
        </div>

        {list.length > 1 && (
          <section className="mt-8" aria-label="আরও জরিপ">
            <h2 className="text-xl font-bold text-ink">আরও জরিপ</h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {list
                .filter((s) => s.id !== now?.id)
                .map((s) => {
                  const best = s.results && s.results.total > 0 && (s.my_vote !== null || s.status === 'closed') ? [...s.results.per_option].sort((a, b) => b.count - a.count)[0] : null;
                  return (
                    <li key={s.id}>
                      <button type="button" onClick={() => show(s.id)} className="jk-card flex h-full w-full flex-col items-start gap-1.5 p-4 text-left" data-testid="survey-more">
                        <span className="text-[13px] font-semibold text-ink-soft">📍 {s.target_label}</span>
                        <span className="text-base font-bold leading-snug text-ink [overflow-wrap:anywhere]">{s.question}</span>
                        <span className="mt-auto pt-1 text-sm font-bold text-[color:var(--chip-blue-tx)]">
                          {best ? `এগিয়ে: ${best.option}, ${bnNum(best.pct)}%` : s.my_vote !== null ? 'আপনার ভোট দেওয়া আছে' : s.in_scope === false ? 'অন্য এলাকার জরিপ' : 'মত দিন'}
                        </span>
                      </button>
                    </li>
                  );
                })}
            </ul>
          </section>
        )}

        <section className="mt-8" aria-labelledby="how">
          <h2 id="how" className="text-xl font-bold text-ink">
            কীভাবে ভোট দেবেন
          </h2>
          <ol className="mt-3 grid gap-3 sm:grid-cols-3">
            {STEPS.map(([e, t, x], i) => (
              <li key={t} className="jk-card flex items-start gap-3 p-4">
                <span aria-hidden className="text-3xl leading-none">{e}</span>
                <span className="min-w-0">
                  <b className="block text-base leading-snug text-ink">
                    {bnNum(i + 1)}. {t}
                  </b>
                  <span className="mt-1 block text-sm leading-relaxed text-ink-soft">{x}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="jk-card mt-6 p-4 sm:p-5" aria-labelledby="what">
          <h2 id="what" className="text-lg font-bold text-ink">
            কী নিয়ে জরিপ হয়, কে চালান
          </h2>
          <p className="mt-1 max-w-3xl text-[15px] leading-relaxed text-ink-soft">এলাকার যে কোনো প্রশ্ন, দুই থেকে ছয়টা উত্তরসহ। সারা দেশ থেকে একটা ইউনিয়ন পর্যন্ত, যে এলাকার জন্য জরিপ, শুধু সেখানকার সদস্যরা ভোট দেন। বাকিরা জরিপটা দেখতে পারেন। জরিপ চালু আর শেষ করেন সাইটের অ্যাডমিন।</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {SURVEY_IDEAS.map((x) => (
              <li key={x.name} className="rounded-full bg-overlay px-3 py-1.5 text-sm font-semibold text-ink">
                <span aria-hidden>{x.emoji}</span> {x.name}
              </li>
            ))}
          </ul>
        </section>
      </main>
      <BottomNav />
    </>
  );
}

const weight = (s: SurveyWithState) => (s.my_vote !== null ? 2 : s.in_scope === false ? 3 : 0);
