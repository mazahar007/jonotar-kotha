'use client';

import Link from 'next/link';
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
  return (
    <div className={`mt-14 grid grid-cols-2 gap-8 xl:col-span-2 xl:mt-0 ${cols.length === 4 ? 'sm:grid-cols-4' : cols.length <= 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`} data-testid="footer-columns">
      {cols.map((col, i) => (
        <div key={i}>
          {col.title && <h3 className="text-base font-bold text-ink">{col.title}</h3>}
          <ul role="list" className="mt-4 space-y-3">
            {col.links.map((l, j) => (
              <li key={j}>
                {l.href.startsWith('https://') ? (
                  <a href={l.href} target="_blank" rel="noopener noreferrer" className="text-sm text-ink-soft transition-colors hover:text-ink">
                    {l.label}
                  </a>
                ) : (
                  <Link href={l.href} className="text-sm text-ink-soft transition-colors hover:text-ink">
                    {l.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
