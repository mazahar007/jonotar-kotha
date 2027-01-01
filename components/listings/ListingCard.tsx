'use client';

import { IconChevronRight, IconClock, IconPin, IconX } from '../icons';
import { bnNum, timeAgoBn } from '@/lib/time';
import { KINDS, isDone, type Listing } from '@/lib/listings-types';
import MessageButton from '@/components/dm/MessageButton';
import AgroDetailPanel from '../agro/AgroDetailPanel';
import JobDetailPanel from '../jobs/JobDetailPanel';
import DoneButton from './DoneButton';
import TourPanel, { TourMeta } from '../travel/TourPanel';

export const catEmoji = (l: Pick<Listing, 'kind' | 'category'>) => KINDS[l.kind].categories.find((c) => c.key === l.category)?.emoji ?? KINDS[l.kind].emoji;

/** "আর ৫ দিন বাকি" / "আজ শেষ দিন" for a deadline. */
export function deadline(iso: string | null): { text: string; tone: string } | null {
  if (!iso) return null;
  const days = Math.ceil((+new Date(iso) - Date.now()) / 864e5);
  if (days < 0) return { text: 'সময় শেষ', tone: 'bg-overlay text-ink-soft' };
  if (days <= 1) return { text: 'আজ শেষ দিন', tone: 'chip-red' };
  if (days <= 5) return { text: `আর ${bnNum(days)} দিন বাকি`, tone: 'chip-amber' };
  return { text: `শেষ: ${new Date(iso).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' })}`, tone: 'chip-green' };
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
  const job = l.kind === 'job';
  const dl = job ? deadline(l.expires_at) : null;
  const monthly = l.kind === 'rent' || l.kind === 'tuition';
  const price = l.kind === 'agro' || monthly ? money(e.price) : null;
  const over = isDone(l);
  const pay = job && e.salary ? String(e.salary) : '';
  const sub = job
    ? [e.org, e.job_type].filter(Boolean).join(', ')
    : l.kind === 'agro'
      ? [e.product, e.quantity ? `${bnNum(Number(e.quantity))} ${e.unit ?? ''}`.trim() : ''].filter(Boolean).join(', ')
      : l.kind === 'coop'
        ? [e.product, e.target ? `লক্ষ্য ${bnNum(Number(e.target))} ${e.unit ?? ''}`.trim() : ''].filter(Boolean).join(', ')
        : l.kind === 'agrosvc'
          ? String(e.office ?? '')
          : l.kind === 'lost'
            ? [e.place, e.when].filter(Boolean).join(', ')
            : l.kind === 'rent'
              ? [e.rooms, e.forwhom].filter(Boolean).join(', ')
              : l.kind === 'tuition'
                ? [e.class, e.subject].filter(Boolean).join(', ')
                : '';
  const text = l.kind === 'travel' ? l.body : l.kind === 'tour' ? String(e.services ?? '') : '';
  // a real picture gets the whole width; without one the card stays short, with the kind's icon
  const photo = !job && l.image;
  return (
    <button type="button" onClick={() => onOpen(l)} className="jk-card group flex h-full min-w-0 flex-col overflow-hidden text-left" data-testid="listing-card" data-over={over ? '' : undefined}>
      {photo && (
        <span className="relative block w-full overflow-hidden">
          <Cover l={l} className="aspect-[16/10] w-full transition duration-500 group-hover:scale-[1.03]" />
          <span className="absolute left-3 top-3 rounded-full bg-black/65 px-3 py-1 text-[13px] font-semibold text-white">
            {catEmoji(l)} {l.category}
          </span>
        </span>
      )}
      <span className="flex w-full flex-1 flex-col p-4">
        <span className="flex items-start gap-3.5">
          {!photo &&
            (l.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={l.image} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-2xl border border-line object-cover" />
            ) : (
              <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-[28px] ${job ? 'bg-violet-500/15' : `bg-gradient-to-br ${KINDS[l.kind].tone}`}`} aria-hidden>
                {catEmoji(l)}
              </span>
            ))}
          <span className="min-w-0 flex-1">
            {e.side && (
              <span className={`mb-1 mr-1.5 inline-block rounded-full px-2.5 py-0.5 text-[13px] font-bold ${e.side === 'হারিয়েছে' ? 'chip-red' : 'chip-green'}`}>{String(e.side)}</span>
            )}
            {!photo && <span className={`${e.side ? '' : 'block '}text-[13px] font-semibold text-[color:var(--chip-blue-tx)]`}>{l.category}</span>}
            <span className="line-clamp-2 break-words text-[17px] font-bold leading-snug text-ink">{l.title}</span>
            {sub && <span className="mt-0.5 line-clamp-1 text-[15px] text-ink-soft">{sub}</span>}
          </span>
        </span>
        {(price || pay) && (
          <span className="mt-2.5 block text-xl font-bold leading-tight text-[color:var(--chip-green-tx)]">
            {price ?? pay}
            {price && e.unit && <span className="text-[15px] font-semibold text-ink-soft"> প্রতি {String(e.unit)}</span>}
            {price && monthly && <span className="text-[15px] font-semibold text-ink-soft"> মাসে</span>}
          </span>
        )}
        {text && <span className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-ink-soft">{text}</span>}
        {l.kind === 'tour' && <TourMeta l={l} />}
        {job && l.seller?.verified && (
          <span className="mt-2 block text-[13px] font-semibold text-[color:var(--chip-green-tx)]" data-testid="card-employer-verified">
            ✓ যাচাইকৃত নিয়োগকর্তা
          </span>
        )}
        {(l.kind === 'agro' || l.kind === 'coop') && l.seller && (l.seller.count > 0 || l.seller.verified) && (
          <span className="mt-2 flex flex-wrap items-center gap-x-3 text-[13px] font-semibold text-ink" data-testid="card-seller">
            {l.seller.count > 0 && (
              <span>
                <span className="text-amber-500">★</span> {bnNum((l.seller.avg ?? 0).toFixed(1))} <span className="text-ink-soft">({bnNum(l.seller.count)} রেটিং)</span>
              </span>
            )}
            {l.seller.verified && <span className="text-[color:var(--chip-green-tx)]">✓ যাচাইকৃত</span>}
          </span>
        )}
        {l.kind === 'travel' && e.best_time && (
          <span className="mt-2 flex items-center gap-1.5 text-[15px] font-semibold text-[color:var(--chip-amber-tx)]">
            <IconClock className="h-4 w-4 shrink-0" />
            <span className="min-w-0">ভালো সময়: {String(e.best_time)}</span>
          </span>
        )}
        <span className="mt-auto flex items-center justify-between gap-3 pt-3 text-sm text-ink-soft">
          <span className="flex min-w-0 items-center gap-1.5">
            <IconPin className="h-4 w-4 shrink-0" />
            <span className="truncate">{l.area_label}</span>
          </span>
          {over ? <span className="chip-green shrink-0 rounded-full px-2.5 py-1 text-[13px] font-bold" data-testid="card-done">✓ {cfg.done?.label}</span> : dl ? <span className={`shrink-0 rounded-full px-2.5 py-1 text-[13px] font-bold ${dl.tone}`}>{dl.text}</span> : l.kind !== 'travel' && l.kind !== 'tour' && <span className="shrink-0">{timeAgoBn(l.created_at)}</span>}
        </span>
      </span>
      {l.sample && <span className="sr-only">নমুনা</span>}
      <span className="sr-only">{cfg.title}</span>
    </button>
  );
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
      <p className="flex items-center gap-1.5 text-xs font-bold text-ink-soft">
        <IconPin className="h-3.5 w-3.5" /> কোথায়
      </p>
      <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1.5">
        {rows.map((r) => (
          <p key={r.lv} className="text-sm">
            <span className="text-xs font-semibold text-ink-soft">{r.lv}: </span>
            <b className="text-ink">{r.name}</b>
          </p>
        ))}
      </div>
    </div>
  );
}

const CONTACT_KINDS = new Set<Listing['kind']>(['agro', 'tour', 'lost', 'rent', 'tuition']);

/** Full view in a sheet (phones) / dialog (wide screens). */
export function ListingDetail({ l, onClose }: { l: Listing; onClose: () => void }) {
  const cfg = KINDS[l.kind];
  const e = l.extra ?? {};
  const dl = l.kind !== 'travel' && !cfg.chatOnly ? deadline(l.expires_at) : null;
  const over = isDone(l);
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
        {(l.image || (l.kind !== 'job' && !cfg.chatOnly)) && <Cover l={l} className="aspect-[16/9] w-full" />}
        <div className="space-y-4 p-5 sm:p-6">
          <div>
            <p className="text-[13px] font-bold text-brand">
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
              {dl && <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-bold ${dl.tone}`}>{dl.text}</span>}
            </p>
          </div>
          {(l.kind === 'travel' || l.kind === 'tour') && <Where l={l} />}
          {facts.length > 0 && (
            <dl className="grid grid-cols-2 gap-2">
              {facts.map((f) => (
                <div key={f.label} className={`rounded-2xl bg-overlay px-3 py-2.5 ${(f.value ?? '').length > 32 ? 'col-span-2' : ''}`}>
                  <dt className="text-xs font-semibold text-ink-soft">{f.label}</dt>
                  <dd className="mt-0.5 break-words text-sm font-bold text-ink">{f.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {over && (
            <p className="chip-green rounded-2xl px-4 py-3 text-base font-bold" data-testid="detail-done">
              ✓ {cfg.done?.label}
            </p>
          )}
          {l.body && <p className="whitespace-pre-line break-words leading-relaxed text-ink">{l.body}</p>}
          {(l.kind === 'agro' || l.kind === 'coop') && <AgroDetailPanel l={l} />}
          {l.kind === 'job' && <JobDetailPanel l={l} />}
          {l.kind === 'tour' && <TourPanel l={l} />}
          {l.kind === 'agrosvc' && e.source && (
            <a href={String(e.source)} target="_blank" rel="noopener noreferrer" className="block break-all text-[13px] font-semibold text-brand underline">
              📄 তথ্যের উৎস: {String(e.source)}
            </a>
          )}
          {cfg.done && <DoneButton l={l} />}
          {cfg.warn && !over && (
            <div className="rounded-2xl border-2 border-amber-500/40 p-3.5" data-testid="detail-warn">
              <p className="font-bold text-ink">⚠️ {cfg.warn.title}</p>
              <p className="mt-0.5 text-[15px] leading-relaxed text-ink-soft">{cfg.warn.text}</p>
            </div>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            {/* in-site chat with the poster (agro / group-sale also have it in the seller box) */}
            {chatable && !contactIsChat && l.kind !== 'agro' && l.kind !== 'coop' && <MessageButton listingId={l.id} ownerId={l.member_id} wide />}
            {over && contactIsChat ? null : contactIsChat ? (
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
          <p className="text-xs leading-relaxed text-ink-soft">
            {l.sample
              ? 'এটি নমুনা — ডাটাবেস যুক্ত হলে আসল তথ্য দেখাবে।'
              : l.by_admin
                ? 'জনতার কথা এডমিনের যোগ করা তথ্য।'
                : cfg.chatOnly
                  ? 'সদস্যের দেওয়া খবর, এডমিন দেখে প্রকাশ করেছেন। সত্যি কিনা নিজে মিলিয়ে নিন।'
                  : 'সদস্যের দেওয়া তথ্য, এডমিন দেখে প্রকাশ করেছেন। লেনদেন বা আবেদনের আগে নিজে যাচাই করে নিন — অগ্রিম টাকা চাইলে সতর্ক থাকুন।'}
          </p>
        </div>
      </div>
    </div>
  );
}
