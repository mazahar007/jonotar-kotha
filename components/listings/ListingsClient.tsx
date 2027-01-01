'use client';

import Link from '@/components/ui/WarmLink';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import BottomNav from '../BottomNav';
import SectionHeader from '../SectionHeader';
import { CardSkeletons, EmptyBox, FilterChips, SearchBox } from '../ui/kit';
import AreaFilter, { NO_AREA } from './AreaFilter';
import { useAreaDefault } from './useAreaDefault';
import ListingCard, { ListingDetail } from './ListingCard';
import ListingForm from './ListingForm';
import type { ServiceIcon, Tone } from '@/lib/services-catalog';
import AgroHubTop, { AgroTiles } from '../agro/AgroHubTop';
import TravelDoor from '../travel/TravelDoor';
import TravelTabs from '../travel/TravelTabs';
import MyPosts from './MyPosts';
import { SourceNote } from '../ui/kit';
import { bnNum } from '@/lib/time';
import { useMember } from '@/lib/member';
import { KINDS, type Listing, type ListingKind, type ListingPage } from '@/lib/listings-types';

const PAGE_SIZE = 15;

/** the section's icon, as in the home grid */
const MARK: Partial<Record<ListingKind, [ServiceIcon, Tone]>> = { job: ['job', 'violet'], agro: ['agro', 'green'], travel: ['travel', 'teal'], lost: ['lost', 'amber'], rent: ['rent', 'blue'], tuition: ['rent', 'violet'] };
const TILE: Record<ListingKind, string> = {
  job: 'bg-sky-500/15 text-sky-300',
  agro: 'bg-emerald-500/15 text-emerald-300',
  travel: 'bg-orange-500/15 text-orange-300',
  coop: 'bg-teal-500/15 text-teal-300',
  agrosvc: 'bg-blue-500/15 text-blue-300',
  tour: 'bg-sky-500/15 text-sky-300',
  lost: 'bg-amber-500/15 text-amber-300',
  rent: 'bg-blue-500/15 text-blue-300',
  tuition: 'bg-violet-500/15 text-violet-300',
};

/**
 * One page for চাকরির বাজার / এগ্রো বিজনেস হাব / ভ্রমণ গাইড: search, category chips,
 * area filter (বিভাগ → … → ইউনিয়ন), a card grid with "আরও দেখুন" (keyset paging),
 * a detail sheet, and the member post form.
 */
export default function ListingsClient({
  kind,
  lockCategory,
  title,
  subtitle,
  emoji,
  backTo,
}: {
  kind: ListingKind;
  /** show only this category (e.g. কৃষি যন্ত্র ভাড়া) and post into it */
  lockCategory?: string;
  title?: string;
  subtitle?: string;
  emoji?: string;
  /** "← এগ্রো হাব" style link above the title */
  backTo?: { href: string; label: string };
}) {
  const cfg = KINDS[kind];
  const hub = kind === 'agro' && !lockCategory;
  const { member } = useMember();
  const [cat, setCat] = useState(lockCategory ?? '');
  const [q, setQ] = useState('');
  /** sections that end: what is still open first; 'done' = the ones that worked out */
  const [st, setSt] = useState<'open' | 'done' | 'হারিয়েছে' | 'পাওয়া গেছে'>('open');
  const [mineKey, setMineKey] = useState(0);
  const [rows, setRows] = useState<Listing[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [open, setOpen] = useState<Listing | null>(null);
  const [posting, setPosting] = useState(false);
  const [toast, setToast] = useState('');
  const [areaName, setAreaName] = useState('');
  // a search from the home page arrives as ?q=
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get('q');
    if (v) setQ(v);
  }, []);
  // "＋ খবর দিন" on the home page opens the form for a member
  useEffect(() => {
    if (member && cfg.chatOnly && new URLSearchParams(window.location.search).get('post')) {
      setPosting(true);
      history.replaceState(history.state, '', cfg.path);
    }
  }, [member, cfg]);
  const reqId = useRef(0);
  // ভ্রমণ গাইড / ট্যুর সেবা: numbered-style pages of PAGE_SIZE instead of "আরও দেখুন"
  const paged = kind === 'travel' || kind === 'tour';
  const [pageIdx, setPageIdx] = useState(0);
  const [pageBusy, setPageBusy] = useState(false);
  const cursors = useRef<(string | null)[]>([null]);
  const listTop = useRef<HTMLDivElement | null>(null);

  // the member's own area by default (like the roads list); their choice is remembered per section
  const ad = useAreaDefault(`jk_area_${kind}`);
  const { ready } = ad;
  // sections tagged only down to উপজেলা ignore the member's ইউনিয়ন
  const A = ad.area;
  const area = useMemo(() => (cfg.depth === 'union' ? A : { ...A, union: null }), [A, cfg.depth]);
  const pickArea = ad.setArea;

  const url = useCallback(
    (cursor?: string | null) => {
      const u = new URLSearchParams({ kind });
      if (area.union) u.set('union', String(area.union));
      else if (area.upazila) u.set('upazila', String(area.upazila));
      else if (area.district) u.set('district', String(area.district));
      else if (area.division) u.set('division', String(area.division));
      if (cat) u.set('category', cat);
      if (q.trim()) u.set('q', q.trim());
      if (cfg.done) {
        u.set('state', st === 'done' ? 'done' : 'open');
        if (st !== 'done' && st !== 'open') u.set('side', st);
      }
      if (cursor) u.set('cursor', cursor);
      if (paged) u.set('limit', String(PAGE_SIZE));
      return `/api/listings?${u}`;
    },
    [kind, area, cat, q, paged, st, cfg.done]
  );

  useEffect(() => {
    if (!ready) return;
    const id = ++reqId.current;
    setRows(null);
    cursors.current = [null];
    setPageIdx(0);
    const t = setTimeout(
      () => {
        fetch(url())
          .then((r) => (r.ok ? r.json() : null))
          .then((d: ListingPage | null) => {
            if (id !== reqId.current) return;
            setRows(d?.rows ?? []);
            setNext(d?.next ?? null);
          })
          .catch(() => id === reqId.current && setRows([]));
      },
      q.trim() ? 300 : 0
    );
    return () => clearTimeout(t);
  }, [url, q, ready]);

  async function loadMore() {
    if (!next) return;
    setMore(true);
    const d: ListingPage | null = await fetch(url(next))
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    setRows((cur) => [...(cur ?? []), ...(d?.rows ?? [])]);
    setNext(d?.next ?? null);
    setMore(false);
  }

  async function goPage(delta: 1 | -1) {
    const target = pageIdx + delta;
    if (target < 0 || pageBusy) return;
    if (delta === 1) {
      if (!next) return;
      cursors.current[target] = next;
    }
    setPageBusy(true);
    const d: ListingPage | null = await fetch(url(cursors.current[target]))
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    setPageBusy(false);
    if (!d) return;
    setRows(d.rows);
    setNext(d.next);
    setPageIdx(target);
    listTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const areaActive = !!(area.division || area.district || area.upazila || area.union);
  const imageGrid = kind !== 'job';
  const imageCols = hub ? 'sm:grid-cols-2 xl:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-3';

  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4" data-testid={`listings-${kind}`}>
        {backTo && (
          <Link href={backTo.href} className="mb-1 inline-flex min-h-11 items-center gap-1 text-sm font-bold text-brand">
            ← {backTo.label}
          </Link>
        )}
        <SectionHeader
          as="h1"
          gradient
          mark={emoji ? undefined : MARK[kind]}
          icon={
            <span className="text-2xl" aria-hidden>
              {emoji ?? cfg.emoji}
            </span>
          }
          tileClassName={TILE[kind]}
          title={title ?? cfg.title}
          subtitle={subtitle ?? cfg.subtitle}
          action={
            !cfg.memberCanPost ? undefined : member ? (
              <button onClick={() => setPosting(true)} className="btn-gradient inline-flex min-h-11 items-center whitespace-nowrap rounded-xl px-5 text-sm font-bold text-white" data-testid="listing-post">
                {lockCategory ? '＋ যন্ত্র ভাড়ার বিজ্ঞাপন দিন' : cfg.postCta}
              </button>
            ) : (
              <Link href={`/signin?returnTo=${cfg.path}`} className="inline-flex min-h-11 items-center whitespace-nowrap rounded-xl border border-line-strong px-5 text-sm font-bold text-ink hover:bg-overlay">
                লগইন করে পোস্ট দিন
              </Link>
            )
          }
        />

        {/* এগ্রো হাব on wide screens: the options sit in a column on the right, everything else on the left */}
        <div className={hub ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start lg:gap-6' : ''}>
        <div className="min-w-0">
        {(kind === 'travel' || kind === 'tour') && <TravelTabs active={kind} />}
        {kind === 'travel' && <TravelDoor />}
        {(kind === 'rent' || kind === 'tuition') && (
          <nav className="mt-4 grid grid-cols-2 gap-2 sm:max-w-md" aria-label="বাসা না টিউশন" data-testid="rent-tabs">
            {(['rent', 'tuition'] as const).map((k) => (
              <Link key={k} href={KINDS[k].path} aria-current={kind === k ? 'page' : undefined} className="jk-pick" data-on={kind === k ? '' : undefined}>
                <span className="text-2xl" aria-hidden>{KINDS[k].emoji}</span>
                <span className="block font-bold">{KINDS[k].title}</span>
              </Link>
            ))}
          </nav>
        )}
        {cfg.warn && (
          <div className="mt-4">
            <SourceNote title={cfg.warn.title} testId="listing-warn">{cfg.warn.text}</SourceNote>
          </div>
        )}
        {cfg.done && member && <MyPosts kinds={kind === 'lost' ? ['lost'] : ['rent', 'tuition']} refresh={mineKey} onOpen={setOpen} />}

        {/* search + area on one line where there is room, then the kinds */}
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,19rem)]">
          <SearchBox
            value={q}
            onChange={setQ}
            testId="listing-search"
            placeholder={cfg.search ? cfg.search : kind === 'job' ? 'পদের নাম লিখে খুঁজুন' : kind === 'agro' ? 'পণ্যের নাম লিখে খুঁজুন' : kind === 'tour' ? 'প্রতিষ্ঠানের নাম লিখে খুঁজুন' : 'জায়গার নাম লিখে খুঁজুন'}
          />
          <AreaFilter value={area} onChange={pickArea} depth={cfg.depth} testId="listing-area" onLabel={setAreaName} onReset={ad.changed ? ad.reset : undefined} />
        </div>
        {!lockCategory && (
          <div className="mt-2.5">
            <FilterChips value={cat} onChange={setCat} testId="listing-cats" options={[{ value: '', label: 'সব' }, ...cfg.categories.map((c) => ({ value: c.key, label: c.key, emoji: c.emoji }))]} />
          </div>
        )}

        {cfg.done && (
          <div className="mt-2">
            <FilterChips
              value={st}
              onChange={(v) => setSt(v as typeof st)}
              label="অবস্থা"
              testId="listing-state"
              options={
                kind === 'lost'
                  ? [{ value: 'open', label: 'এখনো খোঁজা হচ্ছে' }, { value: 'হারিয়েছে', label: 'হারিয়েছে', dot: 'bg-red-500' }, { value: 'পাওয়া গেছে', label: 'পাওয়া গেছে', dot: 'bg-emerald-500' }, { value: 'done', label: '✓ মিলেছে' }]
                  : [{ value: 'open', label: kind === 'rent' ? 'এখন খালি' : 'এখন খুঁজছেন' }, { value: 'done', label: `✓ ${cfg.done.label}` }]
              }
            />
          </div>
        )}

        {hub && <AgroHubTop area={area} areaName={areaName} />}

        {kind === 'job' && (
          <nav className="mt-4 grid grid-cols-4 gap-2 sm:gap-2.5" aria-label="আমার চাকরির ডেস্ক" data-testid="jobs-tiles">
            {[
              ['/jobs/me?tab=profile', '🧾', 'প্রোফাইল', 'একবার বানান'],
              ['/jobs/me?tab=applied', '📨', 'আবেদন', 'অবস্থা দেখুন'],
              ['/jobs/me?tab=saved', '🔖', 'সেভ করা', 'পরে আবেদন'],
              ['/jobs/me?tab=alerts', '🔔', 'অ্যালার্ট', 'নতুন এলেই জানুন'],
            ].map(([href, e, title, text]) => (
              <Link key={href} href={href} className="jk-card flex min-w-0 flex-col items-center gap-1 px-1.5 py-3 text-center sm:flex-row sm:gap-3 sm:p-3 sm:text-left">
                <span className="text-2xl leading-none" aria-hidden>
                  {e}
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-bold leading-tight text-ink sm:text-[15px]">{title}</span>
                  <span className="hidden truncate text-[13px] text-ink-soft sm:block">{text}</span>
                </span>
              </Link>
            ))}
          </nav>
        )}

        {hub && <h2 className="mt-8 text-lg font-extrabold text-ink">📢 বেচা-কেনার বিজ্ঞাপন</h2>}
        <div ref={listTop} className={`scroll-mt-28 ${hub ? 'mt-3' : 'mt-5'}`}>
          {rows === null ? (
            <CardSkeletons className={`grid gap-3 sm:gap-4 ${imageGrid ? imageCols : 'md:grid-cols-2 xl:grid-cols-3'}`} />
          ) : rows.length === 0 ? (
            <EmptyBox emoji={cfg.emoji} title={q || cat || areaActive ? 'মিল পাওয়া যায়নি' : cfg.emptyText} text={q || cat || areaActive ? 'অন্য এলাকা বা ধরন বেছে দেখুন।' : 'প্রথম পোস্টটা আপনিই দিন।'}>
              {(q || (cat && !lockCategory) || areaActive) && (
                <button
                  type="button"
                  className="jk-act"
                  data-kind="main"
                  onClick={() => {
                    setQ('');
                    if (!lockCategory) setCat('');
                    pickArea(NO_AREA);
                  }}
                >
                  সব ফিল্টার সরান
                </button>
              )}
            </EmptyBox>
          ) : (
            <>
              <div className={`grid gap-3 sm:gap-4 ${imageGrid ? imageCols : 'md:grid-cols-2 xl:grid-cols-3'}`}>
                {rows.map((l) => (
                  <ListingCard key={l.id} l={l} onOpen={setOpen} />
                ))}
              </div>
              {paged && (pageIdx > 0 || next) && (
                <nav className="mt-6 flex items-center justify-center gap-3" aria-label="পাতা" data-testid="listing-pager">
                  <button onClick={() => goPage(-1)} disabled={pageIdx === 0 || pageBusy} className="min-h-11 rounded-xl border border-line-strong px-5 text-sm font-bold text-ink hover:bg-overlay disabled:opacity-40" data-testid="page-prev">
                    ← আগের
                  </button>
                  <span className="rounded-xl bg-overlay px-4 py-2.5 text-sm font-bold text-ink" data-testid="page-now">
                    পাতা {bnNum(pageIdx + 1)}
                  </span>
                  <button onClick={() => goPage(1)} disabled={!next || pageBusy} className="min-h-11 rounded-xl border border-line-strong px-5 text-sm font-bold text-ink hover:bg-overlay disabled:opacity-40" data-testid="page-next">
                    পরের →
                  </button>
                </nav>
              )}
              {!paged && next && (
                <div className="mt-6 flex justify-center">
                  <button onClick={loadMore} disabled={more} className="min-h-11 rounded-xl border border-line-strong px-6 text-sm font-bold text-ink hover:bg-overlay disabled:opacity-60" data-testid="listing-more">
                    {more ? 'আনা হচ্ছে…' : 'আরও দেখুন'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
        </div>
        {hub && (
          <aside className="hidden lg:sticky lg:top-28 lg:mt-6 lg:block" aria-label="এগ্রো হাবের সেবা">
            <p className="mb-2 px-1 text-[13px] font-bold text-ink-soft">এগ্রো সেবা</p>
            <AgroTiles vertical />
          </aside>
        )}
        </div>
      </main>
      <BottomNav />
      {open && <ListingDetail l={open} onClose={() => setOpen(null)} />}
      {posting && (
        <ListingForm
          kind={kind}
          lockCategory={lockCategory}
          defaultArea={areaActive ? area : undefined}
          onClose={() => setPosting(false)}
          onSaved={() => {
            setPosting(false);
            setMineKey((n) => n + 1);
            setToast('✅ পাঠানো হয়েছে — এডমিন দেখে প্রকাশ করবেন।');
            setTimeout(() => setToast(''), 5000);
          }}
        />
      )}
      {toast && (
        <div className="fixed inset-x-4 bottom-24 z-[90] mx-auto max-w-md rounded-2xl bg-emerald-600 px-4 py-3 text-center text-sm font-bold text-white shadow-xl" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
