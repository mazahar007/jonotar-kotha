'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import BottomNav from '../BottomNav';
import SectionHeader from '../SectionHeader';
import ScrollRow from '../ScrollRow';
import AreaFilter, { NO_AREA, type AreaValue } from '../listings/AreaFilter';
import { useAreaDefault } from '../listings/useAreaDefault';
import { QuestionCard, topicEmoji } from './AgroHubTop';
import { IconX } from '../icons';
import { getStoredToken, useMember } from '@/lib/member';
import { uploadImage } from '@/lib/image-client';
import { bnNum, timeAgoBn } from '@/lib/time';
import { QA_TOPICS, type Answer, type Question } from '@/lib/agro-types';

const hdr = (): Record<string, string> => {
  const t = getStoredToken();
  return { 'Content-Type': 'application/json', ...(t ? { 'x-member-token': t } : {}) };
};
const inputCls = 'w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-brand';

/** /agro/qa — কৃষি পরামর্শ প্রশ্নোত্তর: list with filters, ask form, and a question sheet with answers. */
export default function QAClient() {
  const { member } = useMember();
  const ad = useAreaDefault('jk_area_qa_v2');
  const { area, ready } = ad;
  const setArea = ad.setArea;
  const [topic, setTopic] = useState('');
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Question[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);
  const req = useRef(0);

  // deep links: ?q=<id> opens a question, ?ask=1 opens the form
  useEffect(() => {
    const sp = new URLSearchParams(location.search);
    const id = Number(sp.get('q'));
    if (id) setOpenId(id);
    if (sp.get('ask')) setAsking(true);
  }, []);

  const url = useCallback(
    (cursor?: string | null) => {
      const u = new URLSearchParams();
      if (area.union) u.set('union', String(area.union));
      else if (area.upazila) u.set('upazila', String(area.upazila));
      else if (area.district) u.set('district', String(area.district));
      else if (area.division) u.set('division', String(area.division));
      if (topic) u.set('topic', topic);
      if (q.trim()) u.set('q', q.trim());
      if (cursor) u.set('cursor', cursor);
      return `/api/agro/questions?${u}`;
    },
    [area, topic, q]
  );
  const load = useCallback(
    (fresh = false) => {
      const id = ++req.current;
      setRows(null);
      fetch(url() + (fresh ? `&fresh=${Date.now()}` : ''))
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (id !== req.current) return;
          setRows(d?.rows ?? []);
          setNext(d?.next ?? null);
        })
        .catch(() => setRows([]));
    },
    [url]
  );
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => load(), q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q, ready]);

  async function more() {
    if (!next) return;
    const d = await fetch(url(next))
      .then((r) => r.json())
      .catch(() => null);
    setRows((c) => [...(c ?? []), ...(d?.rows ?? [])]);
    setNext(d?.next ?? null);
  }
  const areaActive = !!(area.division || area.district || area.upazila || area.union);
  const open = (id: number | null) => {
    setOpenId(id);
    const u = new URL(location.href);
    if (id) u.searchParams.set('q', String(id));
    else u.searchParams.delete('q');
    history.replaceState(null, '', u);
  };

  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4" data-testid="agro-qa">
        <Link href="/agro" className="mb-2 inline-flex items-center gap-1 text-sm font-bold text-brand">
          ← এগ্রো বিজনেস হাব
        </Link>
        <SectionHeader
          as="h1"
          gradient
          icon={
            <span className="text-2xl" aria-hidden>
              🧑‍🌾
            </span>
          }
          tileClassName="bg-emerald-500/15 text-emerald-300"
          title="কৃষি পরামর্শ"
          subtitle="ফসলের রোগ-পোকা, সার-মাটি, সেচ, গবাদিপশু, মাছ — ছবিসহ প্রশ্ন করুন। যাচাইকৃত পরামর্শদাতার উত্তর সবার আগে, সবুজ ব্যাজসহ দেখায়।"
          action={
            member ? (
              <button onClick={() => setAsking(true)} className="inline-flex min-h-11 items-center whitespace-nowrap rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white hover:bg-emerald-700" data-testid="qa-ask-open">
                ＋ প্রশ্ন করুন
              </button>
            ) : (
              <Link href="/signin?returnTo=/agro/qa" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-xl border border-line-strong px-5 text-sm font-bold text-ink hover:bg-overlay">
                লগইন করে প্রশ্ন করুন
              </Link>
            )
          }
        />

        <div className="mt-6 space-y-3 rounded-3xl border border-line bg-surface/70 p-3 sm:p-4">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 প্রশ্ন খুঁজুন (যেমন: পাতা হলুদ)" className="min-h-12 w-full rounded-2xl border border-line bg-surface px-4 text-[15px] text-ink outline-none focus:border-brand" />
          <ScrollRow className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 [@media(pointer:fine)]:mx-0 [@media(pointer:fine)]:px-0" testId="qa-topics">
            {[{ key: '', emoji: '✨' }, ...QA_TOPICS].map((t) => (
              <button key={t.key || 'all'} onClick={() => setTopic(t.key)} aria-pressed={topic === t.key} className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-bold transition ${topic === t.key ? 'bg-emerald-600 text-white' : 'bg-overlay text-ink-soft hover:text-ink'}`}>
                {t.emoji} {t.key || 'সব'}
              </button>
            ))}
          </ScrollRow>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <AreaFilter value={area} onChange={setArea} depth="union" testId="qa-area" />
            {areaActive && (
              <button onClick={() => setArea(NO_AREA)} className="min-h-10 self-start rounded-xl px-3 text-sm font-bold text-brand underline underline-offset-2" data-testid="qa-all-areas">
                ✕ সব এলাকা
              </button>
            )}
            {ad.changed && (
              <button onClick={ad.reset} className="min-h-10 self-start rounded-xl px-3 text-sm font-bold text-emerald-500 underline underline-offset-2">
                📍 আমার এলাকা
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 grid gap-2 text-xs sm:grid-cols-3" aria-label="কীভাবে কাজ করে">
          {[
            ['📸', 'ছবিসহ প্রশ্ন করুন', 'রোগ-পোকার ছবি দিলে সঠিক পরামর্শ পাওয়া সহজ'],
            ['✅', 'সবুজ ব্যাজের উত্তর', 'যাচাইকৃত পরামর্শদাতার উত্তর সবার আগে'],
            ['🔒', 'ফোন নম্বর নয়', 'উত্তরে ফোন/ইমেইল লেখা যায় না — সবাই নিরাপদ'],
          ].map(([e, t, x]) => (
            <p key={t} className="flex items-start gap-2 rounded-2xl bg-overlay/60 px-3 py-2.5">
              <span className="text-lg" aria-hidden>{e}</span>
              <span><b className="block text-ink">{t}</b><span className="text-ink-soft">{x}</span></span>
            </p>
          ))}
        </div>

        <div className="mt-5">
          {rows === null ? (
            <div className="grid gap-3 md:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-2xl bg-overlay" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-line px-6 py-12 text-center" data-testid="qa-empty">
              <p className="text-4xl" aria-hidden>🌱</p>
              <p className="mt-3 font-bold text-ink">{areaActive || topic || q ? 'এই ফিল্টারে কোনো প্রশ্ন নেই' : 'এখনো কোনো প্রশ্ন নেই'}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {areaActive && (
                  <button onClick={() => setArea(NO_AREA)} className="min-h-11 rounded-xl border border-line-strong px-5 text-sm font-bold text-ink hover:bg-overlay">
                    সারা দেশের প্রশ্ন দেখুন
                  </button>
                )}
                {member ? (
                  <button onClick={() => setAsking(true)} className="min-h-11 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white hover:bg-emerald-700">
                    ＋ প্রশ্নটা আপনিই করুন
                  </button>
                ) : (
                  <Link href="/signin?returnTo=/agro/qa" className="inline-flex min-h-11 items-center rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white">
                    লগইন করে প্রশ্ন করুন
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {rows.map((r) => (
                <div key={r.id} onClickCapture={(e) => (e.preventDefault(), open(r.id))}>
                  <QuestionCard q={r} href={`/agro/qa?q=${r.id}`} />
                </div>
              ))}
            </div>
          )}
          {next && (
            <div className="mt-5 flex justify-center">
              <button onClick={more} className="min-h-11 rounded-xl border border-line-strong px-6 text-sm font-bold text-ink hover:bg-overlay">
                আরও দেখুন
              </button>
            </div>
          )}
        </div>
      </main>
      <BottomNav />
      {openId && <QuestionSheet id={openId} onClose={() => open(null)} />}
      {asking && (
        <AskForm
          defaultArea={ad.hasHome ? ad.homeArea : area}
          onClose={() => setAsking(false)}
          onDone={(qq) => {
            setAsking(false);
            load(true);
            open(qq.id);
          }}
        />
      )}
    </>
  );
}

function QuestionSheet({ id, onClose }: { id: number; onClose: () => void }) {
  const { member } = useMember();
  const [d, setD] = useState<{ question: Question; answers: Answer[] } | null | 'none'>(null);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    fetch(`/api/agro/questions/${id}`, { headers: hdr() })
      .then((r) => (r.ok ? r.json() : 'none'))
      .then(setD)
      .catch(() => setD('none'));
  }, [id]);
  useEffect(load, [load]);

  async function answer() {
    setMsg('');
    setBusy(true);
    const res = await fetch(`/api/agro/questions/${id}`, { method: 'POST', headers: hdr(), body: JSON.stringify({ body: text }) }).catch(() => null);
    setBusy(false);
    const j = await res?.json().catch(() => ({}));
    if (!res?.ok) return setMsg(j?.error || 'পাঠানো যায়নি');
    setText('');
    load();
  }
  async function helpful(a: Answer) {
    if (!member || a.voted) return;
    const res = await fetch(`/api/agro/answers/${a.id}/helpful`, { method: 'POST', headers: hdr() }).catch(() => null);
    if (res?.ok) load();
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" data-testid="qa-sheet">
      <button type="button" aria-label="বন্ধ করুন" onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-surface shadow-2xl sm:max-w-2xl sm:rounded-3xl">
        <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white">
          <IconX className="h-4 w-4" />
        </button>
        {d === null ? (
          <div className="m-6 h-40 animate-pulse rounded-2xl bg-overlay" />
        ) : d === 'none' ? (
          <p className="p-8 text-center text-ink-soft">প্রশ্নটি পাওয়া যায়নি।</p>
        ) : (
          <>
            {d.question.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={d.question.image} alt="" className="max-h-[50dvh] w-full object-contain bg-black" />
            )}
            <div className="space-y-4 p-5 sm:p-6">
              <div>
                <p className="text-xs font-bold text-emerald-500">
                  {topicEmoji(d.question.topic)} {d.question.topic}
                  {d.question.crop ? ` · ${d.question.crop}` : ''}
                </p>
                <h2 className="mt-1 break-words pr-8 text-xl font-extrabold leading-snug text-ink">{d.question.title}</h2>
                <p className="mt-1 text-xs text-ink-soft">
                  {d.question.asker ?? 'সদস্য'} · {d.question.area_label} · {timeAgoBn(d.question.created_at)}
                </p>
                {d.question.body && <p className="mt-3 whitespace-pre-line break-words text-ink">{d.question.body}</p>}
              </div>

              <div>
                <h3 className="mb-2 font-bold text-ink">{d.answers.length ? `${bnNum(d.answers.length)}টি উত্তর` : 'এখনো উত্তর আসেনি'}</h3>
                <ul className="space-y-2.5">
                  {d.answers.map((a) => (
                    <li key={a.id} className={`rounded-2xl border p-3.5 ${a.expert ? 'border-emerald-500/40 bg-emerald-500/[0.07]' : 'border-line bg-overlay/50'}`} data-testid="qa-answer">
                      <p className="flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">
                        <b className="text-ink">{a.author ?? 'সদস্য'}</b>
                        {a.expert && <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">✓ {a.expert_title || 'পরামর্শদাতা'}</span>}
                        <span>· {timeAgoBn(a.created_at)}</span>
                      </p>
                      <p className="mt-1.5 whitespace-pre-line break-words text-sm leading-relaxed text-ink">{a.body}</p>
                      <button
                        type="button"
                        onClick={() => helpful(a)}
                        disabled={!member || a.voted}
                        className={`mt-2 rounded-full px-3 py-1 text-xs font-bold ${a.voted ? 'bg-emerald-600 text-white' : 'bg-surface text-ink-soft hover:text-ink'} disabled:cursor-default`}
                        data-testid="qa-helpful"
                      >
                        👍 কাজে লেগেছে{a.helpful ? ` · ${bnNum(a.helpful)}` : ''}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-ink">
                ⚠️ কীটনাশক বা ওষুধের নাম ও মাত্রা প্রয়োগের আগে উপজেলা কৃষি / প্রাণিসম্পদ অফিসে নিশ্চিত হোন। এখানের উত্তর সদস্য ও পরামর্শদাতাদের মত।
              </p>

              {member ? (
                <div className="space-y-2">
                  <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={3000} placeholder="আপনার পরামর্শ লিখুন (ফোন নম্বর নয়)" className={inputCls} data-testid="qa-answer-text" />
                  {msg && <p className="text-sm font-semibold text-red-500">{msg}</p>}
                  <button onClick={answer} disabled={busy || text.trim().length < 5} className="min-h-11 w-full rounded-xl bg-emerald-600 text-sm font-bold text-white disabled:opacity-40" data-testid="qa-answer-send">
                    {busy ? 'পাঠানো হচ্ছে…' : 'উত্তর দিন'}
                  </button>
                </div>
              ) : (
                <p className="text-sm text-ink">
                  উত্তর দিতে{' '}
                  <Link href={`/signin?returnTo=${encodeURIComponent(`/agro/qa?q=${id}`)}`} className="font-bold text-brand underline">
                    লগইন করুন
                  </Link>
                  ।
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function AskForm({ defaultArea, onClose, onDone }: { defaultArea: AreaValue; onClose: () => void; onDone: (q: Question) => void }) {
  const [topic, setTopic] = useState('');
  const [crop, setCrop] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [image, setImage] = useState('');
  const [area, setArea] = useState<AreaValue>(defaultArea);
  const [busy, setBusy] = useState(false);
  const [up, setUp] = useState(false);
  const [msg, setMsg] = useState('');

  async function send() {
    setMsg('');
    if (!topic) return setMsg('বিষয় বাছুন');
    if (title.trim().length < 5) return setMsg('প্রশ্নটা একটু খুলে লিখুন');
    if (!area.district) return setMsg('এলাকা বাছুন (অন্তত জেলা)');
    setBusy(true);
    const res = await fetch('/api/agro/questions', {
      method: 'POST',
      headers: hdr(),
      body: JSON.stringify({ topic, crop, title, body, image, division_id: area.division, district_id: area.district, upazila_id: area.upazila }),
    }).catch(() => null);
    setBusy(false);
    const d = await res?.json().catch(() => ({}));
    if (!res?.ok) return setMsg(d?.error || 'পাঠানো যায়নি');
    onDone(d as Question);
  }

  return (
    <div className="fixed inset-0 z-[85] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" data-testid="qa-ask">
      <button type="button" aria-label="বন্ধ করুন" onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative max-h-[94dvh] w-full overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-2xl sm:max-w-xl sm:rounded-3xl">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-ink">🧑‍🌾 প্রশ্ন করুন</h2>
            <p className="text-xs text-ink-soft">ছবি দিলে দ্রুত সঠিক উত্তর পাবেন। ফোন নম্বর বা ইমেইল লিখবেন না।</p>
          </div>
          <button onClick={onClose} aria-label="বন্ধ করুন" className="rounded-full p-2 text-ink-soft hover:bg-overlay">
            <IconX className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {QA_TOPICS.map((t) => (
              <button key={t.key} type="button" onClick={() => setTopic(t.key)} aria-pressed={topic === t.key} className={`rounded-full px-3 py-1.5 text-xs font-bold ${topic === t.key ? 'bg-emerald-600 text-white' : 'bg-overlay text-ink-soft'}`}>
                {t.emoji} {t.key}
              </button>
            ))}
          </div>
          <input value={crop} onChange={(e) => setCrop(e.target.value)} placeholder="ফসল / প্রাণী (যেমন: বোরো ধান, গাভী)" maxLength={40} className={inputCls} />
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="সমস্যাটা এক লাইনে (যেমন: ধানের পাতা হলুদ হয়ে যাচ্ছে)" maxLength={160} className={inputCls} data-testid="qa-title" />
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={2000} placeholder="বিস্তারিত: কবে থেকে, কতটা জমিতে, কী দিয়েছেন" className={inputCls} />
          <div className="flex items-center gap-3">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image} alt="" className="h-20 w-28 rounded-xl object-cover" />
            ) : (
              <span className="flex h-20 w-28 items-center justify-center rounded-xl border border-dashed border-line text-xs text-ink-soft">ছবি নেই</span>
            )}
            <label className="cursor-pointer rounded-xl border border-emerald-600/50 px-3 py-2 text-xs font-bold text-emerald-500">
              {up ? 'আপলোড হচ্ছে…' : image ? 'ছবি বদলান' : '📷 ছবি দিন'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setUp(true);
                  try {
                    setImage(await uploadImage(f, 1280));
                  } catch {
                    setMsg('ছবি দেওয়া যায়নি');
                  }
                  setUp(false);
                }}
              />
            </label>
          </div>
          <AreaFilter value={area} onChange={setArea} depth="upazila" allLabel="বাছুন —" compact />
          {msg && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-500">{msg}</p>}
          <button onClick={send} disabled={busy || up} className="min-h-12 w-full rounded-2xl bg-emerald-600 text-sm font-bold text-white disabled:opacity-50" data-testid="qa-send">
            {busy ? 'পাঠানো হচ্ছে…' : 'প্রশ্ন পাঠান'}
          </button>
        </div>
      </div>
    </div>
  );
}
