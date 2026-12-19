'use client';

import { IconChevronRight, IconClock, IconPin, IconX } from '../icons';
import { bnNum, timeAgoBn } from '@/lib/time';
import { KINDS, type Listing } from '@/lib/listings-types';
import MessageButton from '@/components/dm/MessageButton';
import AgroDetailPanel from '../agro/AgroDetailPanel';
import JobDetailPanel from '../jobs/JobDetailPanel';
import TourPanel, { TourMeta } from '../travel/TourPanel';

export const catEmoji = (l: Pick<Listing, 'kind' | 'category'>) => KINDS[l.kind].categories.find((c) => c.key === l.category)?.emoji ?? KINDS[l.kind].emoji;

/** "আর ৫ দিন বাকি" / "আজ শেষ দিন" for a deadline. */
export function deadline(iso: string | null): { text: string; tone: string } | null {
  if (!iso) return null;
  const days = Math.ceil((+new Date(iso) - Date.now()) / 864e5);
  if (days < 0) return { text: 'সময় শেষ', tone: 'bg-overlay text-ink-soft' };
  if (days <= 1) return { text: 'আজ শেষ দিন', tone: 'bg-red-500/15 text-red-500' };
  if (days <= 5) return { text: `আর ${bnNum(days)} দিন বাকি`, tone: 'bg-amber-500/15 text-amber-500' };
  return { text: `শেষ: ${new Date(iso).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' })}`, tone: 'bg-emerald-500/12 text-emerald-500' };
}

const money = (n: unknown) => (typeof n === 'number' ? `৳${bnNum(n.toLocaleString('en-IN'))}` : null);

/** The picture, or a coloured panel with the category's emoji. */
function Cover({ l, className }: { l: Listing; className: string }) {
  return l.image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={l.image} alt="" loading="lazy" decoding="async" className={`${className} object-cover`} />
  ) : (
    <div className={`${className} flex items-center justify-center bg-gradient-to-br ${KINDS[l.kind].tone}`}>
      <span className="text-5xl drop-shadow-md" aria-hidden>
        {catEmoji(l)}
      </span>
    </div>
  );
}

export default function ListingCard({ l, onOpen }: { l: Listing; onOpen: (l: Listing) => void }) {
  const cfg = KINDS[l.kind];
  const e = l.extra ?? {};

  if (l.kind === 'job') {
    const dl = deadline(l.expires_at);
    return (
      <button
        type="button"
        onClick={() => onOpen(l)}
        className="group flex min-w-0 flex-col rounded-3xl border border-line bg-surface p-4 text-left transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-lg sm:p-5"
        data-testid="listing-card"
      >
        <div className="flex items-start gap-3">
          {l.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={l.image} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-2xl border border-line object-cover" />
          ) : (
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-500/12 text-2xl" aria-hidden>
              {catEmoji(l)}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block break-words text-[15px] font-bold leading-snug text-ink group-hover:text-brand">{l.title}</span>
            {e.org && <span className="mt-0.5 block truncate text-sm text-ink-soft">{String(e.org)}</span>}
            {l.seller?.verified && <span className="mt-1 inline-block rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white" data-testid="card-employer-verified">✓ যাচাইকৃত নিয়োগকর্তা</span>}
          </span>
        </div>
        <span className="mt-3 flex flex-wrap gap-1.5">
          <Chip>{l.category}</Chip>
          {e.job_type && <Chip>{String(e.job_type)}</Chip>}
          {e.salary && <Chip tone="bg-emerald-500/12 text-emerald-500">💰 {String(e.salary)}</Chip>}
        </span>
        <span className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs text-ink-soft">
          <span className="flex min-w-0 items-center gap-1">
            <IconPin className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{l.area_label}</span>
          </span>
          {dl ? <span className={`shrink-0 rounded-full px-2.5 py-1 font-bold ${dl.tone}`}>{dl.text}</span> : <span className="shrink-0">{timeAgoBn(l.created_at)}</span>}
        </span>
      </button>
    );
  }

  // agro + travel: picture on top
  return (
    <button
      type="button"
      onClick={() => onOpen(l)}
      className="group flex min-w-0 flex-col overflow-hidden rounded-3xl border border-line bg-surface text-left transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-lg"
      data-testid="listing-card"
    >
      <span className="relative block">
        <Cover l={l} className="aspect-[16/10] w-full transition duration-500 group-hover:scale-[1.03]" />
        <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur">
          {catEmoji(l)} {l.category}
        </span>
        {l.kind === 'agro' && money(e.price) && (
          <span className="absolute bottom-3 right-3 rounded-xl bg-white/95 px-2.5 py-1 text-sm font-extrabold text-emerald-500 shadow">
            {money(e.price)}
            {e.unit && <span className="text-[11px] font-semibold text-ink-soft">/{String(e.unit)}</span>}
          </span>
        )}
      </span>
      <span className="flex flex-1 flex-col p-4">
        <span className="line-clamp-2 break-words text-[15px] font-bold leading-snug text-ink group-hover:text-brand">{l.title}</span>
        {l.kind === 'agro' && (e.product || e.quantity) && (
          <span className="mt-1 text-sm text-ink-soft">
            {[e.product, e.quantity ? `${bnNum(Number(e.quantity))} ${e.unit ?? ''}`.trim() : ''].filter(Boolean).join(' · ')}
          </span>
        )}
        {l.kind === 'travel' && l.body && <span className="mt-1 line-clamp-2 text-sm text-ink-soft">{l.body}</span>}
        {l.kind === 'tour' && (
          <>
            {e.services && <span className="mt-1 line-clamp-2 text-sm text-ink-soft">{String(e.services)}</span>}
            <TourMeta l={l} />
          </>
        )}
        {l.kind === 'coop' && (
          <span className="mt-1 text-sm text-ink-soft">
            {[e.product, e.target ? `লক্ষ্য ${bnNum(Number(e.target))} ${e.unit ?? ''}`.trim() : ''].filter(Boolean).join(' · ')}
          </span>
        )}
        {(l.kind === 'agro' || l.kind === 'coop') && l.seller && (l.seller.count > 0 || l.seller.verified) && (
          <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs" data-testid="card-seller">
            {l.seller.count > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2 py-0.5 font-bold text-ink">
                <span className="text-amber-500">★</span> {bnNum((l.seller.avg ?? 0).toFixed(1))}
                <span className="font-semibold text-ink-soft">· {bnNum(l.seller.count)} রেটিং</span>
              </span>
            )}
            {l.seller.verified && <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">✓ যাচাইকৃত</span>}
          </span>
        )}
        {l.kind === 'agrosvc' && e.office && <span className="mt-1 text-sm font-semibold text-ink-soft">🏢 {String(e.office)}</span>}
        <span className="mt-auto block pt-3 text-xs text-ink-soft">
          <span className="flex items-start gap-1.5">
            <IconPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="min-w-0 flex-1 break-words leading-snug">{l.area_label}</span>
            {l.kind !== 'travel' && l.kind !== 'tour' && <span className="shrink-0 pl-2">{timeAgoBn(l.created_at)}</span>}
          </span>
          {l.kind === 'travel' && e.best_time && (
            <span className="mt-2 flex items-start gap-1.5 rounded-xl bg-orange-500/10 px-2.5 py-1.5 font-semibold text-orange-600 dark:text-orange-400">
              <IconClock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="min-w-0 flex-1 leading-snug">যাওয়ার ভালো সময়: {String(e.best_time)}</span>
            </span>
          )}
        </span>
      </span>
      {l.sample && <span className="sr-only">নমুনা</span>}
      <span className="sr-only">{cfg.title}</span>
    </button>
  );
}

function Chip({ children, tone = 'bg-overlay text-ink-soft' }: { children: React.ReactNode; tone?: string }) {
  return <span className={`max-w-full truncate rounded-full px-2.5 py-1 text-[11px] font-semibold ${tone}`}>{children}</span>;
}

/** "কোথায়": ইউনিয়ন · উপজেলা · জেলা as separate labelled boxes (taken from the saved area label). */
function Where({ l }: { l: Listing }) {
  const parts = l.area_label.split(', ').filter(Boolean);
  const levels: string[] = [];
  if (l.union_id) levels.push('ইউনিয়ন');
  if (l.upazila_id) levels.push('উপজেলা');
  levels.push('জেলা');
  const rows = levels.map((lv, i) => ({ lv, name: parts[i] })).filter((r) => r.name);
  if (!rows.length) return null;
  return (
    <div className="rounded-2xl bg-overlay p-3" data-testid="listing-where">
      <p className="flex items-center gap-1.5 text-[11px] font-bold text-ink-soft">
        <IconPin className="h-3.5 w-3.5" /> কোথায়
      </p>
      <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1.5">
        {rows.map((r) => (
          <p key={r.lv} className="text-sm">
            <span className="text-[11px] font-semibold text-ink-soft">{r.lv}: </span>
            <b className="text-ink">{r.name}</b>
          </p>
        ))}
      </div>
    </div>
  );
}

const CONTACT_KINDS = new Set<Listing['kind']>(['agro', 'tour']);

/** Full view in a sheet (phones) / dialog (wide screens). */
export function ListingDetail({ l, onClose }: { l: Listing; onClose: () => void }) {
  const cfg = KINDS[l.kind];
  const e = l.extra ?? {};
  const dl = l.kind !== 'travel' ? deadline(l.expires_at) : null;
  const facts = cfg.extra
    .filter((f) => f.type !== 'url' && !f.key.startsWith('google_') && f.key !== 'map' && f.key !== 'source' && e[f.key] !== undefined && e[f.key] !== '')
    .map((f) => ({ label: f.label, value: f.type === 'number' ? (f.key === 'price' ? money(e[f.key]) : bnNum(Number(e[f.key]))) : String(e[f.key]) }));
  const chatable = !l.by_admin && !!l.member_id && !l.sample;
  // ads whose main button means "contact the poster": it opens the in-site chat instead of an outside link
  const contactIsChat = chatable && CONTACT_KINDS.has(l.kind);
  const linkBtn = l.link ? (
    <a href={l.link} target="_blank" rel="noopener noreferrer nofollow" className="btn-gradient inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-5 text-sm font-bold text-white">
      {cfg.linkCta} <IconChevronRight className="h-4 w-4" />
    </a>
  ) : null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={l.title} data-testid="listing-detail">
      <button type="button" aria-label="বন্ধ করুন" onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-surface shadow-2xl sm:max-w-2xl sm:rounded-3xl">
        <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white">
          <IconX className="h-4 w-4" />
        </button>
        {(l.image || l.kind !== 'job') && <Cover l={l} className="aspect-[16/9] w-full" />}
        <div className="space-y-4 p-5 sm:p-6">
          <div>
            <p className="text-xs font-bold text-brand">
              {catEmoji(l)} {l.category} · {cfg.title}
            </p>
            <h2 className="mt-1 break-words text-xl font-extrabold leading-snug text-ink sm:text-2xl">{l.title}</h2>
            {l.kind === 'job' && e.org && <p className="mt-1 text-ink-soft">{String(e.org)}</p>}
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
              <span className="inline-flex items-center gap-1">
                <IconPin className="h-4 w-4" /> {l.area_label}
              </span>
              <span className="inline-flex items-center gap-1">
                <IconClock className="h-4 w-4" /> {timeAgoBn(l.created_at)}
              </span>
              {dl && <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${dl.tone}`}>{dl.text}</span>}
            </p>
          </div>
          {(l.kind === 'travel' || l.kind === 'tour') && <Where l={l} />}
          {facts.length > 0 && (
            <dl className="grid grid-cols-2 gap-2">
              {facts.map((f) => (
                <div key={f.label} className={`rounded-2xl bg-overlay px-3 py-2.5 ${(f.value ?? '').length > 32 ? 'col-span-2' : ''}`}>
                  <dt className="text-[11px] font-semibold text-ink-soft">{f.label}</dt>
                  <dd className="mt-0.5 break-words text-sm font-bold text-ink">{f.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {l.body && <p className="whitespace-pre-line break-words leading-relaxed text-ink">{l.body}</p>}
          {(l.kind === 'agro' || l.kind === 'coop') && <AgroDetailPanel l={l} />}
          {l.kind === 'job' && <JobDetailPanel l={l} />}
          {l.kind === 'tour' && <TourPanel l={l} />}
          {l.kind === 'agrosvc' && e.source && (
            <a href={String(e.source)} target="_blank" rel="noopener noreferrer" className="block break-all text-xs font-semibold text-brand underline">
              📄 তথ্যের উৎস: {String(e.source)}
            </a>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            {/* in-site chat with the poster (agro / group-sale also have it in the seller box) */}
            {chatable && !contactIsChat && l.kind !== 'agro' && l.kind !== 'coop' && <MessageButton listingId={l.id} ownerId={l.member_id} wide />}
            {contactIsChat ? (
              // "যোগাযোগ" = chat with the poster; logged out → login, then straight into that chat
              <MessageButton listingId={l.id} ownerId={l.member_id} cta={cfg.linkCta} ownerFallback={linkBtn} />
            ) : (
              linkBtn
            )}
            {contactIsChat && l.link && (
              <a href={l.link} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-overlay px-4 text-sm font-bold text-ink hover:bg-surface" data-testid="listing-ext-link">
                🔗 পেজ / লিংক
              </a>
            )}
            {e.map && (
              <a href={String(e.map)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white hover:bg-emerald-700">
                🗺️ ম্যাপে দেখুন
              </a>
            )}
          </div>
          <p className="text-[11px] leading-relaxed text-ink-soft">
            {l.sample
              ? 'এটি নমুনা — ডাটাবেস যুক্ত হলে আসল তথ্য দেখাবে।'
              : l.by_admin
                ? 'জনতার কথা এডমিনের যোগ করা তথ্য।'
                : 'সদস্যের দেওয়া তথ্য, এডমিন দেখে প্রকাশ করেছেন। লেনদেন বা আবেদনের আগে নিজে যাচাই করে নিন — অগ্রিম টাকা চাইলে সতর্ক থাকুন।'}
          </p>
        </div>
      </div>
    </div>
  );
}
