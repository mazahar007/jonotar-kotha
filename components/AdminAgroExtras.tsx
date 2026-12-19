'use client';

import { useEffect, useState } from 'react';
import AreaFilter, { NO_AREA, type AreaValue } from './listings/AreaFilter';
import { bnNum, timeAgoBn } from '@/lib/time';
import { ALERT_KINDS, type AgroAlert, type Answer, type Question } from '@/lib/agro-types';

const inputCls = 'min-h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand';
const post = (body: unknown) => fetch('/api/admin/agro', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const get = (what: string) => fetch(`/api/admin/agro?what=${what}&fresh=${Date.now()}`).then((r) => r.json());

function Fold({ emoji, title, sub, children, testId }: { emoji: string; title: string; sub: string; children: React.ReactNode; testId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="rounded-2xl border border-line bg-surface" data-testid={testId}>
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 p-4 text-left">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-lg" aria-hidden>
          {emoji}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-ink">{title}</span>
          <span className="block text-xs text-ink-soft">{sub}</span>
        </span>
        <span className="text-sm text-ink-soft">{open ? '▴' : '▾'}</span>
      </button>
      {open && <div className="space-y-4 border-t border-line p-4">{children}</div>}
    </section>
  );
}


export type Found = { id: number; name: string; username: string | null; place: string; phone_tail: string | null };

/** Type a name, username, phone or id → pick the member from the list (no need to know the id). */
export function MemberPicker({ onPick, placeholder = 'সদস্যের নাম, ইউজারনেম, ফোন বা আইডি লিখে খুঁজুন', testId }: { onPick: (m: Found) => void; placeholder?: string; testId?: string }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<Found[] | null>(null);
  useEffect(() => {
    if (!q.trim()) return setRes(null);
    const t = setTimeout(() => {
      fetch(`/api/admin/agro?what=members&q=${encodeURIComponent(q.trim())}`)
        .then((r) => r.json())
        .then((d) => setRes(Array.isArray(d) ? d : []))
        .catch(() => setRes([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="relative min-w-0 flex-1">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className={inputCls} data-testid={testId} />
      {res && (
        <ul className="absolute left-0 right-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-xl">
          {res.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => {
                  onPick(m);
                  setQ('');
                  setRes(null);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-overlay"
                data-testid="member-result"
              >
                <span className="min-w-0">
                  <b className="text-ink">{m.name}</b> {m.username && <span className="text-xs text-ink-soft">@{m.username}</span>}
                  <span className="block text-[11px] text-ink-soft">
                    #{m.id}
                    {m.place && ` · ${m.place}`}
                    {m.phone_tail && ` · ফোন ${m.phone_tail}`}
                  </span>
                </span>
                <span className="shrink-0 text-xs font-bold text-emerald-600">বাছুন</span>
              </button>
            </li>
          ))}
          {!res.length && <li className="px-3 py-3 text-sm text-ink-soft">কোনো সদস্য পাওয়া যায়নি</li>}
        </ul>
      )}
    </div>
  );
}

/** Admin → এগ্রো বিজনেস হাব: seasonal alerts, Q&A moderation, advisors, verified sellers and ratings. */
export default function AdminAgroExtras() {
  return (
    <div className="space-y-3">
      <Fold emoji="📢" title="মৌসুমি সতর্কবার্তা" sub="এলাকা ধরে বীজ বোনা, সার, বন্যা-খরার সতর্কতা — চাইলে নোটিফিকেশনও যায়" testId="admin-agro-alerts">
        <Alerts />
      </Fold>
      <Fold emoji="🧑‍🌾" title="কৃষি পরামর্শ — প্রশ্নোত্তর" sub="প্রশ্ন ও উত্তর লুকান / মুছুন; পরামর্শদাতা যোগ করুন" testId="admin-agro-qa">
        <QA />
      </Fold>
      <Fold emoji="✅" title="যাচাইকৃত বিক্রেতা ও রেটিং" sub="বিশ্বস্ত বিক্রেতাকে ব্যাজ দিন; ভুয়া রেটিং মুছুন" testId="admin-agro-trust">
        <Trust />
      </Fold>
    </div>
  );
}

export function AgroAlertsPanel() {
  return <Alerts />;
}
export function AgroQAPanel() {
  return <QA />;
}
export function AgroTrustPanel() {
  return <Trust />;
}

function Alerts() {
  const [rows, setRows] = useState<AgroAlert[] | null>(null);
  const [f, setF] = useState({ kind: 'পরামর্শ', severity: 'info', title: '', body: '', ends_at: '', push: false });
  const [area, setArea] = useState<AreaValue>(NO_AREA);
  const [msg, setMsg] = useState('');
  const load = () => get('alerts').then((d) => setRows(Array.isArray(d) ? d : [])).catch(() => setRows([]));
  useEffect(() => {
    load();
  }, []);
  async function save() {
    setMsg('');
    const res = await post({ action: 'alert', ...f, division_id: area.division, district_id: area.district, upazila_id: area.upazila });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg(d.error || 'হয়নি');
    setMsg(d.pushed ? '✅ প্রকাশ হয়েছে ও নোটিফিকেশন পাঠানো হয়েছে' : '✅ প্রকাশ হয়েছে');
    setF({ ...f, title: '', body: '' });
    load();
  }
  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2">
        <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} className={inputCls}>
          {ALERT_KINDS.map((k) => (
            <option key={k.key} value={k.key}>
              {k.emoji} {k.key}
            </option>
          ))}
        </select>
        <select value={f.severity} onChange={(e) => setF({ ...f, severity: e.target.value })} className={inputCls}>
          <option value="info">সাধারণ (নীল)</option>
          <option value="warning">সতর্কতা (হলুদ)</option>
          <option value="danger">জরুরি (লাল)</option>
        </select>
      </div>
      <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="শিরোনাম (যেমন: আগামী ৩ দিন ভারী বৃষ্টির সম্ভাবনা — পাকা ধান কেটে ফেলুন)" className={inputCls} data-testid="alert-title" />
      <textarea value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} rows={3} placeholder="বিস্তারিত ও করণীয় (উৎস থাকলে লিখুন, যেমন: আবহাওয়া অধিদপ্তর / কৃষি সম্প্রসারণ অধিদপ্তর)" className={`${inputCls} py-2`} />
      <div>
        <p className="mb-1 text-xs font-bold text-ink-soft">কোন এলাকার জন্য (কিছু না বাছলে সারা দেশ)</p>
        <AreaFilter value={area} onChange={setArea} depth="upazila" compact />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-xs font-bold text-ink-soft">
          শেষ তারিখ <input type="date" value={f.ends_at} onChange={(e) => setF({ ...f, ends_at: e.target.value })} className="ml-1 rounded-lg border border-line px-2 py-1 text-sm" />
        </label>
        <label className="flex items-center gap-1.5 text-sm font-semibold text-ink">
          <input type="checkbox" checked={f.push} onChange={(e) => setF({ ...f, push: e.target.checked })} className="h-4 w-4" /> 🔔 নোটিফিকেশনও পাঠান
        </label>
        <button onClick={save} className="ml-auto rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white" data-testid="alert-save">
          প্রকাশ করুন
        </button>
      </div>
      {msg && <p className="text-sm font-semibold text-ink">{msg}</p>}
      <ul className="divide-y divide-line rounded-2xl border border-line">
        {(rows ?? []).map((a) => {
          const over = a.ends_at && +new Date(a.ends_at) < Date.now();
          return (
            <li key={a.id} className={`flex items-start gap-3 p-3 ${over ? 'opacity-50' : ''}`}>
              <span className="min-w-0 flex-1 text-sm">
                <b className="text-ink">{a.title}</b>
                <span className="block text-xs text-ink-soft">
                  {a.kind} · {a.area_label} · {timeAgoBn(a.created_at)}
                  {a.ends_at && ` · শেষ ${new Date(a.ends_at).toLocaleDateString('bn-BD')}`}
                  {a.pushed && ' · 🔔 পাঠানো'}
                  {over && ' · মেয়াদ শেষ'}
                </span>
              </span>
              <button onClick={async () => confirm('মুছবেন?') && (await post({ action: 'alert_delete', id: a.id }), load())} className="text-xs font-bold text-red-500">
                মুছুন
              </button>
            </li>
          );
        })}
        {rows && !rows.length && <li className="p-4 text-center text-sm text-ink-soft">কোনো সতর্কবার্তা নেই</li>}
      </ul>
    </>
  );
}

function QA() {
  const [qs, setQs] = useState<Question[] | null>(null);
  const [as, setAs] = useState<Answer[] | null>(null);
  const [ex, setEx] = useState<{ member_id: number; title: string; name: string | null }[]>([]);
  const [nw, setNw] = useState({ member_id: '', name: '', title: 'উপজেলা কৃষি কর্মকর্তা' });
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [reply, setReply] = useState('');
  const [msg, setMsg] = useState('');
  const load = () => {
    get('questions').then((d) => setQs(d?.rows ?? [])).catch(() => setQs([]));
    get('answers').then((d) => setAs(Array.isArray(d) ? d : [])).catch(() => setAs([]));
    get('experts').then((d) => setEx(Array.isArray(d) ? d : [])).catch(() => setEx([]));
  };
  useEffect(load, []);
  const mod = async (kind: 'question' | 'answer', id: number, op: 'hide' | 'show' | 'delete') => {
    if (op === 'delete' && !confirm('স্থায়ীভাবে মুছবেন?')) return;
    await post({ action: 'moderate', kind, id, op });
    load();
  };
  return (
    <>
      <div>
        <h4 className="mb-2 font-bold text-ink">যাচাইকৃত পরামর্শদাতা</h4>
        <p className="mb-2 text-xs text-ink-soft">এঁদের উত্তর সবার ওপরে সবুজ ব্যাজসহ দেখায়। সদস্যের আইডি এডমিন → সদস্য ট্যাবে পাবেন। অফিসিয়াল উত্তর দিতে নিচের প্রশ্নের পাশে “উত্তর দিন” চাপুন — সাইটে সদস্য হিসেবে লগইন থাকলে সেখান থেকে দেওয়া উত্তর আপনার সদস্য নামেই যায়।</p>
        <div className="flex flex-wrap gap-2">
          {nw.member_id ? (
            <span className="flex min-h-10 items-center gap-2 rounded-xl bg-emerald-500/12 px-3 text-sm font-bold text-ink" data-testid="expert-picked">
              {nw.name} <button type="button" onClick={() => setNw({ ...nw, member_id: '', name: '' })} className="text-xs text-red-500" aria-label="বদলান">✕</button>
            </span>
          ) : (
            <MemberPicker onPick={(m) => setNw({ ...nw, member_id: String(m.id), name: m.name })} testId="expert-search" />
          )}
          <input value={nw.title} onChange={(e) => setNw({ ...nw, title: e.target.value })} placeholder="পদবি" className={`${inputCls} min-w-0 flex-1`} />
          <button
            onClick={async () => {
              setMsg('');
              const r = await post({ action: 'expert', member_id: Number(nw.member_id), title: nw.title });
              if (!r.ok) return setMsg((await r.json().catch(() => ({}))).error || 'হয়নি');
              setNw({ ...nw, member_id: '', name: '' });
              load();
            }}
            className="rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white"
            data-testid="expert-add"
          >
            যোগ করুন
          </button>
        </div>
        {msg && <p className="mt-1 text-sm text-red-500">{msg}</p>}
        <ul className="mt-2 flex flex-wrap gap-2">
          {ex.map((e) => (
            <li key={e.member_id} className="flex items-center gap-2 rounded-full bg-emerald-500/12 px-3 py-1 text-sm">
              <b className="text-ink">{e.name ?? `#${e.member_id}`}</b> <span className="text-xs text-ink-soft">{e.title}</span>
              <button onClick={async () => (await post({ action: 'expert', member_id: e.member_id, title: null }), load())} className="text-xs font-bold text-red-500" aria-label="সরান">
                ✕
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h4 className="mb-2 font-bold text-ink">সর্বশেষ প্রশ্ন</h4>
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {(qs ?? []).map((q) => (
            <li key={q.id} className={`flex flex-wrap items-start gap-3 p-3 ${q.status === 'hidden' ? 'opacity-50' : ''}`}>
              <a href={`/agro/qa?q=${q.id}`} target="_blank" className="min-w-0 flex-1 text-sm">
                <b className="text-ink">{q.title}</b>
                <span className="block text-xs text-ink-soft">
                  {q.topic} · {q.asker ?? 'সদস্য'} · {q.area_label} · {bnNum(q.answers)} উত্তর · {timeAgoBn(q.created_at)}
                  {q.status === 'hidden' && ' · লুকানো'}
                </span>
              </a>
              <button onClick={() => setReplyTo(replyTo === q.id ? null : q.id)} className="text-xs font-bold text-emerald-600" data-testid="admin-qa-reply">
                উত্তর দিন
              </button>
              <button onClick={() => mod('question', q.id, q.status === 'hidden' ? 'show' : 'hide')} className="text-xs font-bold text-amber-600">
                {q.status === 'hidden' ? 'দেখান' : 'লুকান'}
              </button>
              <button onClick={() => mod('question', q.id, 'delete')} className="text-xs font-bold text-red-500">
                মুছুন
              </button>
              {replyTo === q.id && (
                <div className="basis-full space-y-2 pt-2">
                  <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={3} placeholder="অফিসিয়াল উত্তর — “জনতার কথা · অফিসিয়াল উত্তর” নামে দেখাবে" className={`${inputCls} py-2`} data-testid="admin-qa-reply-text" />
                  <button
                    onClick={async () => {
                      const r = await post({ action: 'answer', question_id: q.id, body: reply });
                      if (!r.ok) return setMsg((await r.json().catch(() => ({}))).error || 'হয়নি');
                      setReply('');
                      setReplyTo(null);
                      load();
                    }}
                    disabled={reply.trim().length < 5}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
                    data-testid="admin-qa-reply-send"
                  >
                    উত্তর প্রকাশ করুন
                  </button>
                </div>
              )}
            </li>
          ))}
          {qs && !qs.length && <li className="p-4 text-center text-sm text-ink-soft">কোনো প্রশ্ন নেই</li>}
        </ul>
      </div>
      <div>
        <h4 className="mb-2 font-bold text-ink">সর্বশেষ উত্তর</h4>
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {(as ?? []).map((a) => (
            <li key={a.id} className={`flex items-start gap-3 p-3 ${a.status === 'hidden' ? 'opacity-50' : ''}`}>
              <a href={`/agro/qa?q=${a.question_id}`} target="_blank" className="min-w-0 flex-1 text-sm">
                <span className="line-clamp-2 text-ink">{a.body}</span>
                <span className="block text-xs text-ink-soft">
                  {a.by_admin ? 'এডমিন' : a.author ?? 'সদস্য'}
                  {a.expert && ' · ✓ পরামর্শদাতা'} · 👍 {bnNum(a.helpful)} · {timeAgoBn(a.created_at)}
                </span>
              </a>
              <button onClick={() => mod('answer', a.id, a.status === 'hidden' ? 'show' : 'hide')} className="text-xs font-bold text-amber-600">
                {a.status === 'hidden' ? 'দেখান' : 'লুকান'}
              </button>
              <button onClick={() => mod('answer', a.id, 'delete')} className="text-xs font-bold text-red-500">
                মুছুন
              </button>
            </li>
          ))}
          {as && !as.length && <li className="p-4 text-center text-sm text-ink-soft">কোনো উত্তর নেই</li>}
        </ul>
      </div>
    </>
  );
}

type Seller = { member_id: number; name: string | null; place: string; ads: number; avg: number | null; count: number; verified: boolean };

function Trust() {
  const [rows, setRows] = useState<Seller[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [rs, setRs] = useState<{ id: number; stars: number; comment: string; seller: string | null; rater: string | null; listing_id: number; created_at: string }[]>([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState<number | null>(null);

  const load = (query = q) => {
    setRows(null);
    fetch(`/api/admin/agro?what=sellers&q=${encodeURIComponent(query)}&fresh=${Date.now()}`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.error) setMsg(d.error);
        setRows(d?.rows ?? []);
        setNext(d?.next ?? null);
      })
      .catch(() => setRows([]));
  };
  useEffect(() => {
    const t = setTimeout(() => load(q), q ? 300 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  useEffect(() => {
    get('ratings').then((d) => setRs(Array.isArray(d) ? d : [])).catch(() => setRs([]));
  }, []);

  async function more() {
    if (!next) return;
    const d = await fetch(`/api/admin/agro?what=sellers&cursor=${next}&fresh=${Date.now()}`).then((r) => r.json()).catch(() => null);
    setRows((c) => [...(c ?? []), ...(d?.rows ?? [])]);
    setNext(d?.next ?? null);
  }
  async function badge(id: number, on: boolean) {
    setBusy(id);
    setMsg('');
    const r = await post({ action: 'verify', member_id: id, on });
    setBusy(null);
    if (!r.ok) return setMsg((await r.json().catch(() => ({}))).error || 'হয়নি');
    setRows((c) => (c ?? []).map((x) => (x.member_id === id ? { ...x, verified: on } : x)));
  }
  async function giveToAnyone(m: Found) {
    setMsg('');
    const r = await post({ action: 'verify', member_id: m.id, on: true });
    if (!r.ok) return setMsg((await r.json().catch(() => ({}))).error || 'হয়নি');
    setMsg(`✅ ${m.name}-কে ব্যাজ দেওয়া হয়েছে`);
    load('');
    setQ('');
  }

  return (
    <>
      <div>
        <h4 className="mb-1 font-bold text-ink">বিক্রেতার তালিকা</h4>
        <p className="mb-2 text-xs text-ink-soft">যাঁদের অনুমোদিত বিজ্ঞাপন বা যৌথ বিক্রির গ্রুপ আছে। গড় রেটিং ও রেটিংয়ের সংখ্যা দেখে “✓ ব্যাজ দিন” চাপুন — ওই বিক্রেতার বিজ্ঞাপনে “✓ যাচাইকৃত বিক্রেতা” দেখাবে।</p>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 বিক্রেতার নাম, ফোন বা আইডি দিয়ে খুঁজুন" className={inputCls} data-testid="seller-search" />
        {msg && <p className="mt-2 text-sm font-semibold text-ink">{msg}</p>}
        <ul className="mt-2 divide-y divide-line rounded-2xl border border-line" data-testid="seller-list">
          {rows === null && (
            <li className="p-4">
              <div className="h-12 animate-pulse rounded-xl bg-overlay" />
            </li>
          )}
          {(rows ?? []).map((s) => (
            <li key={s.member_id} className="flex flex-wrap items-center gap-3 p-3" data-testid="seller-row">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 font-bold text-emerald-600">{(s.name ?? '?').charAt(0)}</span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5 font-bold text-ink">
                  {s.name ?? `সদস্য #${s.member_id}`}
                  {s.verified && <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">✓ যাচাইকৃত</span>}
                </span>
                <span className="block text-xs text-ink-soft">
                  #{s.member_id}
                  {s.place && ` · ${s.place}`} · {bnNum(s.ads)}টি বিজ্ঞাপন ·{' '}
                  {s.count ? (
                    <>
                      <span className="text-amber-500">{'★'.repeat(Math.round(s.avg ?? 0))}</span> {bnNum(s.avg ?? 0)} ({bnNum(s.count)}টি রেটিং)
                    </>
                  ) : (
                    'রেটিং নেই'
                  )}
                </span>
              </span>
              {s.verified ? (
                <button disabled={busy === s.member_id} onClick={() => badge(s.member_id, false)} className="rounded-xl border border-line px-3 py-1.5 text-xs font-bold text-red-500 disabled:opacity-50" data-testid="seller-unverify">
                  ব্যাজ সরান
                </button>
              ) : (
                <button disabled={busy === s.member_id} onClick={() => badge(s.member_id, true)} className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50" data-testid="seller-verify">
                  ✓ ব্যাজ দিন
                </button>
              )}
            </li>
          ))}
          {rows && !rows.length && <li className="p-5 text-center text-sm text-ink-soft">{q ? 'এই নামে কোনো বিক্রেতা পাওয়া যায়নি' : 'এখনো কোনো বিক্রেতার অনুমোদিত বিজ্ঞাপন নেই'}</li>}
        </ul>
        {next && !q && (
          <button onClick={more} className="mt-2 rounded-xl border border-line px-4 py-2 text-sm font-bold text-ink hover:bg-overlay">
            আরও দেখুন
          </button>
        )}
      </div>

      <div>
        <h4 className="mb-1 font-bold text-ink">বিজ্ঞাপন ছাড়া কাউকে ব্যাজ দিতে চান?</h4>
        <MemberPicker onPick={giveToAnyone} testId="verify-search" />
      </div>

      <div>
        <h4 className="mb-2 font-bold text-ink">সর্বশেষ রেটিং</h4>
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {rs.map((r) => (
            <li key={r.id} className="flex items-start gap-3 p-3 text-sm">
              <span className="min-w-0 flex-1">
                <span className="text-amber-500">{'★'.repeat(r.stars)}</span> <b className="text-ink">{r.seller ?? 'বিক্রেতা'}</b>
                {r.comment && <span className="text-ink"> — “{r.comment}”</span>}
                <span className="block text-xs text-ink-soft">
                  দিয়েছেন {r.rater ?? 'সদস্য'} · বিজ্ঞাপন #{r.listing_id} · {timeAgoBn(r.created_at)}
                </span>
              </span>
              <button onClick={async () => confirm('রেটিংটা মুছবেন?') && (await post({ action: 'rating_delete', id: r.id }), get('ratings').then((d) => setRs(Array.isArray(d) ? d : [])), load())} className="text-xs font-bold text-red-500">
                মুছুন
              </button>
            </li>
          ))}
          {!rs.length && <li className="p-4 text-center text-sm text-ink-soft">কোনো রেটিং নেই</li>}
        </ul>
      </div>
    </>
  );
}
