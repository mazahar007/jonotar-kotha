'use client';

import Link from 'next/link';
import { useEffect, useState, type CSSProperties } from 'react';
import BottomNav from '../BottomNav';
import { IconCheck, IconChevronRight, IconLink } from '../icons';
import { GUIDES, PASSPORT_FEE, PASSPORT_SPEED, checkedBn, guideOf } from '@/lib/gov-guide';
import { bnNum } from '@/lib/time';

const taka = (n: number) => `৳${bnNum(n.toLocaleString('en-IN'))}`;

/** Pages, years and speed → what one pays. */
function PassportFee() {
  const [pages, setPages] = useState<48 | 64>(48);
  const [years, setYears] = useState<5 | 10>(5);
  const [speed, setSpeed] = useState(0);
  const pick = (on: boolean, set: () => void, label: string, sub?: string) => (
    <button key={label} type="button" onClick={set} aria-pressed={on} className="jk-pick">
      <span className="block font-bold">{label}</span>
      {sub && <span className="block text-[13px] opacity-80">{sub}</span>}
    </button>
  );
  return (
    <div className="space-y-3" data-testid="passport-fee">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="পাতা">
        {pick(pages === 48, () => setPages(48), '৪৮ পাতা')}
        {pick(pages === 64, () => setPages(64), '৬৪ পাতা')}
      </div>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="মেয়াদ">
        {pick(years === 5, () => setYears(5), '৫ বছর')}
        {pick(years === 10, () => setYears(10), '১০ বছর')}
      </div>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="কত দ্রুত">
        {PASSPORT_SPEED.map((s, i) => pick(speed === i, () => setSpeed(i), s.name, s.days))}
      </div>
      <p className="flex items-baseline justify-between gap-3 rounded-2xl bg-overlay px-4 py-3" aria-live="polite">
        <span className="text-[15px] text-ink-soft">মোট ফি, ভ্যাটসহ</span>
        <b className="text-3xl font-extrabold text-[color:var(--chip-green-tx)]" data-testid="passport-total">{taka(PASSPORT_FEE[pages][years][speed])}</b>
      </p>
    </div>
  );
}

export default function GuideDetail({ slug }: { slug: string }) {
  const g = guideOf(slug)!;
  const [part, setPart] = useState(g.parts[0].id);
  // papers already in hand, kept on this device only
  const KEY = `jk_guide_${slug}`;
  const [have, setHave] = useState<string[]>([]);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('q');
    if (q && g.parts.some((p) => p.id === q)) setPart(q);
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (Array.isArray(v)) setHave(v.filter((x) => typeof x === 'string'));
    } catch {
      /* none */
    }
  }, [KEY, g.parts]);
  const p = g.parts.find((x) => x.id === part) ?? g.parts[0];
  const tick = (id: string) =>
    setHave((h) => {
      const n = h.includes(id) ? h.filter((x) => x !== id) : [...h, id];
      try {
        localStorage.setItem(KEY, JSON.stringify(n));
      } catch {
        /* this visit only */
      }
      return n;
    });
  const choose = (id: string) => {
    setPart(id);
    try {
      history.replaceState(history.state, '', `?q=${id}`);
    } catch {
      /* the choice still shows */
    }
  };

  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4" style={{ '--gc': g.color } as CSSProperties} data-testid={`guide-page-${slug}`}>
        <div className="flex items-center gap-3 sm:gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] text-3xl text-white" style={{ background: g.color }} aria-hidden>{g.emoji}</span>
          <h1 className="min-w-0 text-[1.75rem] font-bold leading-[var(--head-lh)] tracking-tight text-ink sm:text-[2.6rem]">{g.name}</h1>
        </div>

        <div className="mt-5">
          <p className="mb-1.5 text-[15px] font-bold text-ink">আপনার কোনটা দরকার?</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="কী দরকার" data-testid="guide-parts">
            {g.parts.map((x) => (
              <button key={x.id} type="button" onClick={() => choose(x.id)} aria-pressed={x.id === part} className="jk-chip">
                {x.name}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-6">
          <div className="space-y-4">
            {p.who && <p className="jk-card jk-solid px-4 py-3 text-base leading-relaxed text-ink">{p.who}</p>}
            <section className="jk-card jk-solid p-4 sm:p-5" aria-labelledby="g-steps">
              <h2 id="g-steps" className="text-xl font-extrabold text-ink">কী করবেন</h2>
              <ol className="jk-steps mt-3">
                {p.steps.map((s, i) => (
                  <li key={s}>
                    <b aria-hidden>{bnNum(i + 1)}</b>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
              <a href={g.apply.url} target="_blank" rel="noopener noreferrer" className="btn-gradient mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-base font-bold text-white sm:w-auto" data-testid="guide-apply">
                {g.apply.name} খুলুন <IconLink className="h-4 w-4" />
              </a>
            </section>
            <section className="jk-card jk-solid p-4 sm:p-5" aria-labelledby="g-papers">
              <h2 id="g-papers" className="text-xl font-extrabold text-ink">কী কী কাগজ লাগবে</h2>
              <p className="mt-0.5 text-[15px] text-ink-soft">হাতে এলে চাপ দিয়ে টিক দিন। টিক শুধু আপনার এই ডিভাইসে থাকে।</p>
              {p.papers.map((x, i) => (
                <div key={i} className="mt-3">
                  {x.title && <h3 className="mb-1 text-base font-bold text-ink">{x.title}</h3>}
                  <ul className="space-y-1.5">
                    {x.items.map((it) => {
                      const id = `${p.id}:${i}:${it}`;
                      const on = have.includes(id);
                      return (
                        <li key={it}>
                          <button type="button" role="checkbox" aria-checked={on} onClick={() => tick(id)} className="jk-paper">
                            <span aria-hidden className="jk-tick">{on && <IconCheck className="h-4 w-4" />}</span>
                            <span className={on ? 'text-ink-soft line-through decoration-1' : ''}>{it}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </section>
          </div>

          <aside className="mt-4 space-y-4 lg:mt-0">
            <section className="jk-card jk-solid p-4 sm:p-5" aria-labelledby="g-fee">
              <h2 id="g-fee" className="mb-3 text-xl font-extrabold text-ink">কত টাকা লাগবে</h2>
              {slug === 'passport' && <PassportFee />}
              {p.fees && (
                <dl className="divide-y divide-[color:var(--line)]">
                  {p.fees.map((f) => (
                    <div key={f.what} className="flex items-baseline justify-between gap-3 py-2.5">
                      <dt className="min-w-0 text-[15px] text-ink">{f.what}</dt>
                      <dd className="shrink-0 text-lg font-extrabold text-[color:var(--chip-green-tx)]">{f.tk ? taka(f.tk) : 'বিনামূল্যে'}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {p.feeNote && <p className="text-[15px] leading-relaxed text-ink-soft">{p.feeNote}</p>}
              {p.time && <p className="mt-3 border-t border-line pt-3 text-[15px] leading-relaxed text-ink"><b>কত দিনে:</b> {p.time}</p>}
            </section>
            {(p.notes || g.help) && (
              <section className="rounded-3xl border-2 border-amber-500/40 bg-surface p-4 sm:p-5">
                <h2 className="text-lg font-extrabold text-ink">মনে রাখবেন</h2>
                <ul className="mt-2 space-y-2 text-[15px] leading-relaxed text-ink">
                  {p.notes?.map((n) => <li key={n}>{n}</li>)}
                  {g.help && <li>{g.help}</li>}
                </ul>
              </section>
            )}
            <section className="jk-card jk-solid p-4 sm:p-5" data-testid="guide-sources">
              <h2 className="text-lg font-extrabold text-ink">তথ্য কোথা থেকে</h2>
              <p className="mt-0.5 text-[15px] text-ink-soft">{checkedBn()} তারিখে সরকারি পাতায় মিলিয়ে দেখা। নিয়ম বা ফি পরে বদলাতে পারে।</p>
              <ul className="mt-2">
                {p.from.map((i) => {
                  const s = g.sources[i];
                  return (
                    <li key={s.url}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-2 py-1 text-[15px] font-semibold text-brand">
                        <span className="min-w-0 flex-1">{s.name}{s.dated && <span className="block text-[13px] font-normal text-ink-soft">পাতার তারিখ {s.dated}</span>}</span>
                        <IconLink className="h-4 w-4 shrink-0" />
                      </a>
                    </li>
                  );
                })}
              </ul>
            </section>
            <nav aria-label="অন্য গাইড" className="jk-card jk-solid overflow-hidden">
              {GUIDES.filter((x) => x.slug !== slug).map((x) => (
                <Link key={x.slug} href={`/guide/${x.slug}`} className="flex min-h-14 items-center gap-3 px-4 text-base font-bold text-ink hover:bg-overlay">
                  <span aria-hidden className="text-xl">{x.emoji}</span>
                  <span className="min-w-0 flex-1">{x.name}</span>
                  <IconChevronRight className="h-4 w-4 text-ink-soft" />
                </Link>
              ))}
            </nav>
          </aside>
        </div>
      </main>
      <BottomNav />
    </>
  );
}
