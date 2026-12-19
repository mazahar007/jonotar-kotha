'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import BottomNav from '../BottomNav';
import SectionHeader from '../SectionHeader';
import ScrollRow from '../ScrollRow';
import AreaFilter, { NO_AREA } from './AreaFilter';
import { useAreaDefault } from './useAreaDefault';
import ListingCard, { ListingDetail } from './ListingCard';
import ListingForm from './ListingForm';
import AgroHubTop, { AgroTiles } from '../agro/AgroHubTop';
import TravelTabs from '../travel/TravelTabs';
import { bnNum } from '@/lib/time';
import { useMember } from '@/lib/member';
import { KINDS, type Listing, type ListingKind, type ListingPage } from '@/lib/listings-types';

const PAGE_SIZE = 15;

const TILE: Record<ListingKind, string> = {
  job: 'bg-sky-500/15 text-sky-300',
  agro: 'bg-emerald-500/15 text-emerald-300',
  travel: 'bg-orange-500/15 text-orange-300',
  coop: 'bg-teal-500/15 text-teal-300',
  agrosvc: 'bg-blue-500/15 text-blue-300',
  tour: 'bg-sky-500/15 text-sky-300',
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
  const [rows, setRows] = useState<Listing[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [open, setOpen] = useState<Listing | null>(null);
  const [posting, setPosting] = useState(false);
  const [toast, setToast] = useState('');
  const [areaName, setAreaName] = useState('');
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
      if (cursor) u.set('cursor', cursor);
      if (paged) u.set('limit', String(PAGE_SIZE));
      return `/api/listings?${u}`;
    },
    [kind, area, cat, q, paged]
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
          <Link href={backTo.href} className="mb-2 inline-flex items-center gap-1 text-sm font-bold text-brand">
            ← {backTo.label}
          </Link>
        )}
        <SectionHeader
          as="h1"
          gradient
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

        <div className="mt-6 space-y-3 rounded-3xl border border-line bg-surface/70 p-3 sm:p-4">
          <label className="relative block">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden>
              🔍
            </span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={kind === 'job' ? 'পদের নাম লিখে খুঁজুন' : kind === 'agro' ? 'পণ্যের নাম লিখে খুঁজুন' : kind === 'tour' ? 'প্রতিষ্ঠানের নাম লিখে খুঁজুন' : 'জায়গার নাম লিখে খুঁজুন'}
              className="min-h-12 w-full rounded-2xl border border-line bg-surface pl-11 pr-4 text-[15px] text-ink outline-none focus:border-brand"
              data-testid="listing-search"
            />
          </label>
          {!lockCategory && <ScrollRow className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [@media(pointer:fine)]:mx-0 [@media(pointer:fine)]:px-0" testId="listing-cats">
            {[{ key: '', emoji: '✨' }, ...cfg.categories].map((c) => (
              <button
                key={c.key || 'all'}
                onClick={() => setCat(c.key)}
                aria-pressed={cat === c.key}
                className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-bold transition ${cat === c.key ? 'bg-brand text-white shadow' : 'bg-overlay text-ink-soft hover:text-ink'}`}
              >
                {c.emoji} {c.key || 'সব'}
              </button>
            ))}
          </ScrollRow>}
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <AreaFilter value={area} onChange={pickArea} depth={cfg.depth} testId="listing-area" onLabel={setAreaName} />
            {areaActive && (
              <button onClick={() => pickArea(NO_AREA)} className="min-h-10 self-start rounded-xl px-3 text-sm font-bold text-brand underline underline-offset-2">
                ✕ সব এলাকা
              </button>
            )}
            {ad.changed && (
              <button onClick={ad.reset} className="min-h-10 self-start rounded-xl px-3 text-sm font-bold text-emerald-500 underline underline-offset-2" data-testid="area-reset">
                📍 আমার এলাকা
              </button>
            )}
          </div>
        </div>

        {hub && <AgroHubTop area={area} areaName={areaName} />}

        {kind === 'job' && (
          <nav className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4" aria-label="আমার চাকরির ডেস্ক" data-testid="jobs-tiles">
            {[
              ['/jobs/me?tab=profile', '🧾', 'আমার প্রোফাইল', 'একবার বানান'],
              ['/jobs/me?tab=applied', '📨', 'আমার আবেদন', 'অবস্থা দেখুন'],
              ['/jobs/me?tab=saved', '🔖', 'সেভ করা', 'পরে আবেদন'],
              ['/jobs/me?tab=alerts', '🔔', 'চাকরির অ্যালার্ট', 'নতুন এলেই জানুন'],
            ].map(([href, e, title, text]) => (
              <Link key={href} href={href} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition hover:-translate-y-0.5 hover:border-sky-500/50">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/12 text-xl" aria-hidden>
                  {e}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-ink">{title}</span>
                  <span className="block truncate text-[11px] text-ink-soft">{text}</span>
                </span>
              </Link>
            ))}
          </nav>
        )}

        {hub && <h2 className="mt-8 text-lg font-extrabold text-ink">📢 বেচা-কেনার বিজ্ঞাপন</h2>}
        <div ref={listTop} className={`scroll-mt-28 ${hub ? 'mt-3' : 'mt-5'}`}>
          {rows === null ? (
            <div className={`grid gap-4 ${imageGrid ? imageCols : 'md:grid-cols-2 xl:grid-cols-3'}`}>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className={`${imageGrid ? 'h-72' : 'h-44'} animate-pulse rounded-3xl bg-overlay`} />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-line px-6 py-12 text-center">
              <p className="text-4xl" aria-hidden>
                {cfg.emoji}
              </p>
              <p className="mt-3 font-bold text-ink">{q || cat || areaActive ? 'মিল পাওয়া যায়নি' : cfg.emptyText}</p>
              <p className="mt-1 text-sm text-ink-soft">{q || cat || areaActive ? 'অন্য এলাকা বা ধরন বেছে দেখুন।' : 'প্রথম পোস্টটা আপনিই দিন।'}</p>
            </div>
          ) : (
            <>
              <div className={`grid gap-4 ${imageGrid ? imageCols : 'md:grid-cols-2 xl:grid-cols-3'}`}>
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
            <p className="mb-2 px-1 text-xs font-bold text-ink-soft">এগ্রো সেবা</p>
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
