'use client';

import { IconChevronDown } from './icons';
import { SmartLink } from './ui/ServiceTile';
import { useEffect, useState } from 'react';
import { DEFAULT_FOOTER, cleanFooter, type FooterColumn } from '@/lib/footer-menu';

/** Footer link columns from admin → মেনু (the last copy is kept in this browser). */
export default function FooterColumns() {
  const [cols, setCols] = useState<FooterColumn[]>(DEFAULT_FOOTER);
  useEffect(() => {
    try {
      const c = localStorage.getItem('jk_footer');
      if (c) setCols(cleanFooter(c));
    } catch {
      /* private mode */
    }
    fetch('/api/footer-menu')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!Array.isArray(d)) return;
        setCols(cleanFooter(d));
        try {
          localStorage.setItem('jk_footer', JSON.stringify(d));
        } catch {
          /* private mode */
        }
      })
      .catch(() => {});
  }, []);
  if (!cols.length) return null;
  const link = (l: FooterColumn['links'][number], j: number) => (
    <li key={j}>
      <SmartLink href={l.href} className="flex min-h-11 items-center text-[15px] text-ink-soft transition-colors hover:text-ink sm:min-h-9">
        {l.label}
      </SmartLink>
    </li>
  );
  return (
    <div className={`mt-6 sm:mt-10 sm:grid sm:gap-8 xl:col-span-2 xl:mt-0 ${cols.length === 4 ? 'sm:grid-cols-4' : cols.length <= 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`} data-testid="footer-columns">
      {cols.map((col, i) => (
        <div key={i}>
          {/* phones: closed headings, so the footer is short; wide screens: open columns */}
          <details className="group border-b border-line sm:hidden">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between text-base font-bold text-ink [&::-webkit-details-marker]:hidden">
              {col.title || 'আরও'}
              <IconChevronDown className="h-5 w-5 text-ink-soft transition-transform group-open:rotate-180" />
            </summary>
            <ul role="list" className="grid grid-cols-2 gap-x-4 pb-3">
              {col.links.map(link)}
            </ul>
          </details>
          <div className="hidden sm:block">
            {col.title && <h3 className="text-base font-bold text-ink">{col.title}</h3>}
            <ul role="list" className="mt-2">
              {col.links.map(link)}
            </ul>
          </div>
        </div>
      ))}
    </div>
  );
}
