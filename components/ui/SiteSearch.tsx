'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { IconChevronRight, IconSearch, IconX } from '../icons';
import ServiceTile, { SmartLink, Tile } from './ServiceTile';
import { searchServices } from '@/lib/services-catalog';
import { useNav } from '@/lib/use-nav';

/**
 * "কী খুঁজছেন?": type a need in Bangla or English. Matching parts of the site come first,
 * then the lists the same word can be looked up in. Enter opens the first one.
 */
export default function SiteSearch({ autoFocus = false, onGo, inline = false }: { autoFocus?: boolean; onGo?: () => void; /** results push the page down instead of floating over it */ inline?: boolean }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const nav = useNav();
  const router = useRouter();
  const hits = useMemo(() => searchServices(q, nav), [q, nav]);
  const done = () => {
    setOpen(false);
    onGo?.();
  };
  const show = q.trim() !== '' && (open || inline);
  return (
    <form
      role="search"
      className="relative"
      onSubmit={(e) => {
        e.preventDefault();
        const to = hits.services[0]?.href ?? hits.lookups[0]?.href;
        if (!to) return;
        done();
        if (to.startsWith('https://')) window.open(to, '_blank', 'noopener');
        else router.push(to);
      }}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOpen(false)}
      onKeyDown={(e) => e.key === 'Escape' && open && (e.stopPropagation(), setOpen(false))}
    >
      <IconSearch className="pointer-events-none absolute left-4 top-[30px] h-6 w-6 -translate-y-1/2 text-brand" />
      <input
        autoFocus={autoFocus}
        value={q}
        onChange={(e) => (setQ(e.target.value), setOpen(true))}
        onFocus={() => setOpen(true)}
        type="search"
        enterKeyHint="search"
        aria-label="সাইটে খুঁজুন"
        placeholder="কী দরকার? ডাক্তার, চাকরি, আলুর দাম…"
        className="jk-field jk-search min-h-[60px] w-full pl-[52px] pr-14 text-base sm:text-lg [&::-webkit-search-cancel-button]:hidden"
        data-testid="site-search"
      />
      {q && (
        <button type="button" onClick={() => setQ('')} aria-label="লেখা মুছুন" className="absolute right-2 top-[30px] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-ink-soft hover:text-ink">
          <IconX className="h-5 w-5" />
        </button>
      )}
      {show && (
        <div
          className={inline ? 'mt-3' : 'absolute inset-x-0 top-full z-40 mt-2 max-h-[min(60dvh,460px)] overflow-y-auto rounded-3xl border border-line bg-surface p-2.5 shadow-2xl shadow-black/30'}
          data-testid="site-search-results"
          // keeps focus in the box on Safari, where a tapped link never gets focus
          onMouseDown={(e) => e.preventDefault()}
        >
          {hits.services.map((s) => (
            <ServiceTile key={s.href} s={s} variant="row" onClick={done} />
          ))}
          <p className="px-2.5 pb-1 pt-3 text-[13px] font-semibold text-ink-soft">“{q.trim()}” খুঁজুন</p>
          {hits.lookups.map((l) => (
            <SmartLink key={l.label} href={l.href} onClick={done} className="flex min-h-12 items-center gap-3 rounded-2xl px-2.5 py-1.5 transition hover:bg-overlay">
              <Tile icon={l.icon} tone={l.tone} size="sm" />
              <span className="min-w-0 flex-1 text-[15px] font-semibold text-ink">{l.label}</span>
              <IconChevronRight className="h-5 w-5 shrink-0 text-ink-soft" />
            </SmartLink>
          ))}
        </div>
      )}
    </form>
  );
}
