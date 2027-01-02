'use client';

import { ListSkeleton } from '@/components/Skeleton';
import { useCallback, useEffect, useRef, useState } from 'react';
import TargetArea from '@/components/survey/TargetArea';
import { SURVEY_IDEAS } from '@/lib/survey-ideas';
import { bnNum } from '@/lib/time';
import type { SurveyTargetLevel, SurveyWithState } from '@/lib/types';
import { useConfirm } from '@/components/ConfirmProvider';
import { BTN_CANCEL, BTN_DELETE } from './adminStyles';

const LEVELS: { value: SurveyTargetLevel; label: string }[] = [
  { value: 'all', label: 'সারা দেশ' },
  { value: 'division', label: 'বিভাগ' },
  { value: 'district', label: 'জেলা' },
  { value: 'upazila', label: 'উপজেলা' },
  { value: 'thana', label: 'থানা' },
  { value: 'union', label: 'ইউনিয়ন' },
];

const inputCls =
  'w-full rounded-xl border border-line bg-surface px-3 py-3 text-base outline-none focus:border-brand';

export default function AdminSurveys() {
  const [surveys, setSurveys] = useState<SurveyWithState[]>([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<number | null>(null);
  const [detail, setDetail] = useState<SurveyWithState | null>(null);

  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [level, setLevel] = useState<SurveyTargetLevel>('all');
  const [target, setTarget] = useState<{ id: number | null; label: string }>({ id: null, label: '' });
  const [done, setDone] = useState('');
  const [tab, setTab] = useState<'active' | 'closed'>('active');
  const form = useRef<HTMLDivElement | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/surveys?all=1', { cache: 'no-store' });
      const data = await res.json();
      setSurveys(Array.isArray(data) ? data : []);
    } catch {
      setSurveys([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const opts = options.map((o) => o.trim()).filter(Boolean);
  /** what is still missing, in the order of the form; empty means ready to publish */
  const missing = !question.trim()
    ? 'প্রশ্ন লিখুন, বা ওপর থেকে একটা তৈরি জরিপ বাছুন'
    : opts.length < 2
      ? 'কমপক্ষে ২টি উত্তর দিন'
      : new Set(opts).size < opts.length
        ? 'একই উত্তর দুবার আছে'
        : level !== 'all' && !target.id
          ? 'জরিপের এলাকা বেছে নিন'
          : '';

  function fill(q: string, o: string[]) {
    setQuestion(q);
    setOptions(o.length < 2 ? [...o, '', ''].slice(0, 2) : o);
    setFormError('');
    setDone('');
  }
  function clear() {
    fill('', []);
    setLevel('all');
    setTarget({ id: null, label: '' });
  }

  async function create() {
    setFormError('');
    setDone('');
    if (missing) return setFormError(missing);
    setSaving(true);
    try {
      const res = await fetch('/api/surveys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: question.trim(), options: opts, target_level: level, target_id: level === 'all' ? null : target.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'তৈরি করা যায়নি');
      clear();
      setTab('active');
      setDone('জরিপ চালু হয়েছে। সদস্যরা এখন থেকেই ভোট দিতে পারবেন।');
      load();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'তৈরি করা যায়নি');
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(s: SurveyWithState) {
    const res = await fetch(`/api/surveys/${s.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: s.status === 'active' ? 'closed' : 'active' }),
    });
    if (res.ok) load();
    else alert('আপডেট করা যায়নি');
  }

  const ask = useConfirm();
  async function remove(id: number) {
    if (!(await ask({ message: 'জরিপটি ও এর সব ভোট মুছে যাবে।' }))) return;
    const res = await fetch(`/api/surveys/${id}`, { method: 'DELETE' });
    if (res.ok) {
      if (openId === id) setOpenId(null);
      load();
    } else alert('মোছা যায়নি');
  }

  async function openResults(id: number) {
    if (openId === id) {
      setOpenId(null);
      setDetail(null);
      return;
    }
    setOpenId(id);
    setDetail(null);
    const res = await fetch(`/api/surveys/${id}`, { cache: 'no-store' });
    if (res.ok) setDetail(await res.json());
  }

  return (
    <div>
      {/* Create form: idea → words → area, with the voter's view beside it */}
      <div ref={form} className="scroll-mt-24 rounded-2xl border border-line bg-surface p-4 shadow-sm sm:p-5" data-testid="survey-form">
        <h2 className="text-lg font-bold text-ink">নতুন জরিপ চালান</h2>
        {done && (
          <p role="status" className="mt-2 rounded-xl bg-emerald-500/15 px-3.5 py-2.5 text-sm font-bold text-emerald-300">
            ✓ {done}{' '}
            <a href="/surveys" target="_blank" rel="noopener" className="underline underline-offset-2">
              দেখে নিন
            </a>
          </p>
        )}

        <h3 className="mt-4 text-sm font-bold text-ink">১. কী নিয়ে জরিপ? একটা বাছলে প্রশ্ন আর উত্তর বসে যাবে</h3>
        <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" data-testid="survey-ideas">
          {SURVEY_IDEAS.map((x) => {
            const on = question === x.question;
            return (
              <button key={x.name} type="button" aria-pressed={on} onClick={() => fill(x.question, x.options)} className={`flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-sm font-bold transition ${on ? 'btn-gradient text-white' : 'border border-line-strong text-ink hover:bg-overlay'}`}>
                <span aria-hidden>{x.emoji}</span> {x.name}
              </button>
            );
          })}
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,21rem)]">
          <div className="min-w-0 space-y-5">
            <div>
              <h3 className="text-sm font-bold text-ink">২. প্রশ্ন আর উত্তর, ইচ্ছামতো বদলান</h3>
              <textarea rows={2} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="যেমন: আপনার এলাকায় কোন রাস্তাটা আগে মেরামত করা দরকার?" aria-label="জরিপের প্রশ্ন" className={`mt-2 ${inputCls}`} />
              <div className="mt-2 space-y-2">
                {options.map((o, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span aria-hidden className="w-5 shrink-0 text-center text-sm font-bold text-ink-soft">
                      {bnNum(i + 1)}
                    </span>
                    <input value={o} onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`উত্তর ${bnNum(i + 1)}`} aria-label={`উত্তর ${bnNum(i + 1)}`} className={inputCls} />
                    {options.length > 2 && (
                      <button type="button" onClick={() => setOptions(options.filter((_, j) => j !== i))} aria-label={`উত্তর ${bnNum(i + 1)} বাদ দিন`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-overlay text-base font-bold text-ink-soft hover:bg-overlay-strong">
                        ✕
                      </button>
                    )}
                  </div>
                ))}
                {options.length < 6 && (
                  <button type="button" onClick={() => setOptions([...options, ''])} className="min-h-11 text-sm font-bold text-brand">
                    ＋ আরেকটা উত্তর (সর্বোচ্চ ৬টা)
                  </button>
                )}
              </div>
            </div>
            <div>
              <h3 className="text-sm font-bold text-ink">৩. কোন এলাকার মানুষ ভোট দেবেন?</h3>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="এলাকার মাপ">
                {LEVELS.map((l) => (
                  <button key={l.value} type="button" aria-pressed={level === l.value} onClick={() => setLevel(l.value)} className={`min-h-11 rounded-xl px-3.5 text-sm font-bold transition ${level === l.value ? 'btn-gradient text-white' : 'bg-overlay text-ink hover:bg-overlay-strong'}`}>
                    {l.label}
                  </button>
                ))}
              </div>
              {level !== 'all' && (
                <div className="mt-2.5">
                  <TargetArea level={level} onChange={(id, label) => setTarget({ id, label })} />
                </div>
              )}
            </div>
          </div>

          <div className="min-w-0">
            <h3 className="text-sm font-bold text-ink">৪. ভোটার যা দেখবেন</h3>
            <div className="mt-2 rounded-2xl border border-line-strong bg-cream p-4" data-testid="survey-preview">
              <p className="text-[13px] font-semibold text-ink-soft">📍 {level === 'all' ? 'সারা দেশ' : target.label || 'এলাকা বাছা হয়নি'}</p>
              <p className={`mt-1.5 text-lg font-bold leading-snug [overflow-wrap:anywhere] ${question.trim() ? 'text-ink' : 'text-ink-soft'}`}>{question.trim() || 'প্রশ্ন এখানে দেখা যাবে'}</p>
              <ol className="mt-3 space-y-1.5">
                {(opts.length ? opts : ['প্রথম উত্তর', 'দ্বিতীয় উত্তর']).map((o, i) => (
                  <li key={i} className="flex min-h-11 items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2">
                    <span className="text-sm font-bold text-ink-soft">{bnNum(i + 1)}</span>
                    <span className={`min-w-0 text-[15px] font-semibold leading-snug [overflow-wrap:anywhere] ${opts.length ? 'text-ink' : 'text-ink-soft'}`}>{o}</span>
                  </li>
                ))}
              </ol>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">প্রকাশের পর প্রশ্ন আর উত্তর এই পাতা থেকে বদলানো যায় না, তাই একবার পড়ে নিন।</p>
            {formError && (
              <p role="alert" className="mt-2 text-sm font-bold text-red-300">
                {formError}
              </p>
            )}
            <div className="mt-3 grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2">
              <button type="button" onClick={create} disabled={saving} className="btn-gradient min-h-12 rounded-xl px-2 font-bold text-white disabled:opacity-50">
                {saving ? 'চালু হচ্ছে…' : 'জরিপ চালু করুন'}
              </button>
              <button type="button" disabled={saving} onClick={clear} className={`min-h-12 rounded-xl ${BTN_CANCEL}`}>
                খালি করুন
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* List */}
      <div className="mb-2 mt-6 flex flex-wrap items-center gap-2" role="group" aria-label="কোন জরিপ">
        <h2 className="mr-1 font-bold text-ink">আপনার জরিপ</h2>
        {(['active', 'closed'] as const).map((k) => (
          <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`min-h-11 rounded-full px-4 text-sm font-bold ${tab === k ? 'btn-gradient text-white' : 'bg-overlay text-ink'}`}>
            {k === 'active' ? 'চলছে' : 'বন্ধ'} {bnNum(surveys.filter((x) => x.status === k).length)}
          </button>
        ))}
      </div>
      {loading && <ListSkeleton rows={4} />}
      <div className="space-y-2">
        {surveys.filter((s) => s.status === tab).map((s) => (
          <div key={s.id} className="rounded-2xl bg-surface border border-line p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-ink">{s.question}</p>
                <p className="mt-0.5 text-xs text-ink-soft">
                  এলাকা: {s.target_label} · মোট ভোট: {bnNum(s.results?.total ?? 0)} ·{' '}
                  {s.status === 'active' ? 'চলমান' : 'বন্ধ'}
                </p>
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${s.status === 'active' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'}`}>
                {s.status === 'active' ? 'চলমান' : 'বন্ধ'}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <button onClick={() => openResults(s.id)} className="rounded-full btn-gradient px-3 py-1.5 text-xs font-bold text-white">
                {openId === s.id ? 'ফলাফল লুকান' : 'ফলাফল দেখুন'}
              </button>
              <button onClick={() => toggleStatus(s)} className="rounded-full border border-line-strong px-3 py-1.5 text-xs font-bold text-ink transition hover:bg-overlay">
                {s.status === 'active' ? 'বন্ধ করুন' : 'আবার চালু করুন'}
              </button>
              <button
                onClick={() => {
                  fill(s.question, s.options);
                  form.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
                }}
                className="rounded-full border border-line-strong px-3 py-1.5 text-xs font-bold text-ink transition hover:bg-overlay"
              >
                এটা দিয়ে নতুন জরিপ
              </button>
              <button onClick={() => remove(s.id)} className={BTN_DELETE}>
                মুছুন
              </button>
            </div>

            {openId === s.id && (
              <div className="mt-4 border-t border-line pt-4">
                {!detail ? (
                  <p className="text-sm text-ink-soft">লোড হচ্ছে...</p>
                ) : (
                  <>
                    <div className="space-y-2.5">
                      {detail.results?.per_option.map((o, i) => (
                        <div key={i}>
                          <div className="mb-1 flex justify-between text-sm">
                            <span className="font-semibold text-ink">{o.option}</span>
                            <span className="text-xs font-bold text-ink-soft">{bnNum(o.pct)}% · {bnNum(o.count)} ভোট</span>
                          </div>
                          <div className="h-2.5 overflow-hidden rounded-full bg-cream-dark">
                            <div className="h-full rounded-full bg-brand" style={{ width: `${o.pct}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>

                    {detail.breakdown && (
                      <>
                        <BreakdownTable title="থানাভিত্তিক ফল" rows={detail.breakdown.by_thana} options={detail.options} />
                        <BreakdownTable title="ইউনিয়নভিত্তিক ফল" rows={detail.breakdown.by_union} options={detail.options} />
                      </>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        ))}
        {!loading && surveys.filter((s) => s.status === tab).length === 0 && (
          <p className="rounded-2xl bg-surface border border-line p-8 text-center text-sm text-ink-soft">{tab === 'active' ? 'এখন কোনো জরিপ চলছে না। ওপরে একটা বিষয় বাছলেই শুরু করতে পারেন।' : 'কোনো বন্ধ জরিপ নেই।'}</p>
        )}
      </div>
    </div>
  );
}

function BreakdownTable({
  title,
  rows,
  options,
}: {
  title: string;
  rows: { name: string; total: number; per_option: number[] }[];
  options: string[];
}) {
  if (rows.length === 0) return null;
  return (
    <div className="mt-5">
      <h3 className="mb-2 text-sm font-bold text-ink">{title}</h3>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[420px] text-left text-xs">
          <thead>
            <tr className="bg-cream text-ink-soft">
              <th className="px-3 py-2 font-bold">এলাকা</th>
              {options.map((o, i) => (
                <th key={i} className="px-3 py-2 font-bold">{o}</th>
              ))}
              <th className="px-3 py-2 font-bold">মোট</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} className="border-t border-line">
                <td className="px-3 py-2 font-semibold text-ink">{r.name}</td>
                {r.per_option.map((c, i) => (
                  <td key={i} className="px-3 py-2 text-ink-soft">{c}</td>
                ))}
                <td className="px-3 py-2 font-bold text-ink">{r.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
