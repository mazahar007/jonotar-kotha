'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

const BAR_H = '28px';

/**
 * A thin bar fixed above the header: date and live clock in Bangladesh time
 * (the same for every visitor). It publishes its height as --clock-h so the
 * header and the page body sit below it. Not shown in the admin panel.
 */
export default function ClockBar() {
  const pathname = usePathname() || '';
  const hidden = pathname.startsWith('/admin');
  const [now, setNow] = useState<Date | null>(null);
  // admin switch (settings → show_clock); the last answer is kept here so a page never flashes the bar
  const [on, setOn] = useState(true);
  useEffect(() => {
    try {
      if (localStorage.getItem('jk_clock') === '0') setOn(false);
    } catch {
      /* private mode */
    }
    fetch('/api/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (!s || typeof s.show_clock !== 'string') return;
        setOn(s.show_clock !== '0');
        try {
          localStorage.setItem('jk_clock', s.show_clock === '0' ? '0' : '1');
        } catch {
          /* private mode */
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const show = !hidden && on;
  useEffect(() => {
    document.documentElement.style.setProperty('--clock-h', show ? BAR_H : '0px');
    return () => document.documentElement.style.setProperty('--clock-h', '0px');
  }, [show]);

  if (!show) return null;
  const tz = 'Asia/Dhaka';
  // the server doesn't know the reader's second: the bar comes first, its numbers a moment later
  const date = !now ? '' : new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })
    .format(now)
    .replace(/,/g, '')
    .toUpperCase();
  const time = !now ? '' : new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now);
  const dateLabel = date.replace(/^(\w+) /, '$1, ');
  return (
    <div
      className="fixed inset-x-0 top-0 z-[60] bg-[#1c1c1c] px-3 text-white lg:px-6"
      style={{ height: BAR_H, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }}
      role="timer"
      aria-label="বাংলাদেশের সময়"
      data-testid="clock-bar"
    >
      {/* same width and side padding as the header pill, so the clock lines up with its right edge */}
      <div className="mx-auto flex h-full max-w-7xl items-center justify-end gap-3 px-4">
        <span className="text-xs font-bold tracking-[0.14em] text-neutral-400">{dateLabel}</span>
        <b className="text-[13px] tracking-[0.06em] tabular-nums">{time}</b>
      </div>
    </div>
  );
}
